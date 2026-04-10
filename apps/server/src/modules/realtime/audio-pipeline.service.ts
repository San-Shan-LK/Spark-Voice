import type { AiProvider } from "../ai/ai-provider";
import type { AsrProvider } from "../ai/asr-provider";
import type { TtsProvider } from "../ai/tts-provider";

interface AudioPipelineInput {
  sessionId: string;
  sequence: number;
  chunkBase64: string;
}

interface AudioPipelineOutput {
  asrText: string;
  isFinal: boolean;
  llmDelta: string;
  ttsChunkBase64: string;
  ttsMimeType: string;
}

export interface SessionSummaryResult {
  summary: string;
  actionItems: string[];
}

export class AudioPipelineService {
  // 内存会话上下文：用于 LLM 多轮对话和结束总结。
  private readonly sessionHistory = new Map<
    string,
    Array<{ role: "user" | "assistant"; content: string }>
  >();
  // 固定单一策略：每 4 个 500ms 分片触发一次完整 AI（约 2 秒语音）。
  private readonly finalEveryN = 4;

  constructor(
    private readonly asrProvider?: AsrProvider,
    private readonly aiProvider?: AiProvider,
    private readonly ttsProvider?: TtsProvider
  ) {}

  async processAudioChunk(input: AudioPipelineInput): Promise<AudioPipelineOutput> {
    const { sequence, sessionId, chunkBase64 } = input;
    const isFinal = sequence % this.finalEveryN === 0;

    // 非 final 分片默认只做轻量回显，减少不必要的模型调用成本与延迟。
    if (!isFinal || !this.asrProvider || !this.aiProvider) {
      return this.createMockResult(sessionId, sequence, isFinal);
    }

    try {
      const asrText = await this.asrProvider.transcribe({ chunkBase64 });
      const history = this.sessionHistory.get(sessionId) ?? [];
      const llmOutput = await this.aiProvider.completeChat({
        sessionId,
        transcript: asrText || "（未识别到清晰语音）",
        history
      });

      const nextHistory = [
        ...history,
        { role: "user" as const, content: asrText || "（未识别到清晰语音）" },
        { role: "assistant" as const, content: llmOutput.text }
      ];
      this.sessionHistory.set(sessionId, nextHistory.slice(-20));

      let ttsChunkBase64 = "";
      let ttsMimeType = "";
      // 仅当有可用 TTS provider 且 LLM 有文本时，才进行语音合成。
      if (this.ttsProvider && llmOutput.text.trim()) {
        const ttsOutput = await this.ttsProvider.synthesize({ text: llmOutput.text });
        ttsChunkBase64 = ttsOutput.chunkBase64;
        ttsMimeType = ttsOutput.mimeType;
      }

      return {
        asrText: asrText || "（未识别到清晰语音）",
        isFinal,
        llmDelta: llmOutput.text || "我收到了你的语音，但暂时没有可返回的内容。",
        ttsChunkBase64,
        ttsMimeType
      };
    } catch {
      // 任一外部模型失败时自动降级，保障主链路可用性。
      return this.createMockResult(sessionId, sequence, isFinal);
    }
  }

  clearSession(sessionId: string): void {
    this.sessionHistory.delete(sessionId);
  }

  getSessionHistory(sessionId: string): Array<{ role: "user" | "assistant"; content: string }> {
    return this.sessionHistory.get(sessionId) ?? [];
  }

  async generateSessionSummary(sessionId: string): Promise<SessionSummaryResult> {
    const history = this.getSessionHistory(sessionId);
    if (!history.length) {
      return {
        summary: "本次会话内容较少，未产生有效总结。",
        actionItems: []
      };
    }

    if (!this.aiProvider) {
      return {
        summary: "会话已结束（当前为 mock 总结）。",
        actionItems: ["配置 OPENAI_API_KEY 以启用真实总结"]
      };
    }

    const transcript = history.map((item) => `${item.role}: ${item.content}`).join("\n");
    const summaryOutput = await this.aiProvider.completeChat({
      sessionId,
      history: [],
      transcript: [
        "请将以下会话总结为 1 段摘要，并提取最多 3 条行动项。",
        "输出格式：",
        "SUMMARY: <摘要>",
        "ACTIONS: item1; item2; item3",
        "",
        transcript
      ].join("\n")
    });

    const text = summaryOutput.text || "";
    const summaryMatch = text.match(/SUMMARY:\s*(.*)/i);
    const actionsMatch = text.match(/ACTIONS:\s*(.*)/i);
    const summary = summaryMatch?.[1]?.trim() || "会话已结束，摘要解析失败。";
    const actionItems =
      actionsMatch?.[1]
        ?.split(";")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 3) ?? [];

    return { summary, actionItems };
  }

  private createMockResult(sessionId: string, sequence: number, isFinal: boolean): AudioPipelineOutput {
    return {
      asrText: `收到音频分片 #${sequence}`,
      isFinal,
      llmDelta: `会话 ${sessionId} 的模拟 LLM 回复片段（seq=${sequence}）。`,
      ttsChunkBase64: "",
      ttsMimeType: ""
    };
  }
}
