import { Module } from "@nestjs/common";
import { AudioPipelineService } from "../realtime/audio-pipeline.service";
import { OpenAiAsrProvider } from "./openai-asr.provider";
import { OpenAiAiProvider } from "./openai-ai.provider";
import { OpenAiTtsProvider } from "./openai-tts.provider";

/** AI 模块：统一装配 ASR/LLM/TTS provider，并暴露 AudioPipelineService。 */
@Module({
  providers: [
    {
      provide: AudioPipelineService,
      useFactory: (): AudioPipelineService => {
        const key = process.env.OPENAI_API_KEY;
        return new AudioPipelineService(
          key ? new OpenAiAsrProvider(key, process.env.OPENAI_ASR_MODEL ?? "whisper-1") : undefined,
          key ? new OpenAiAiProvider(key, process.env.OPENAI_MODEL ?? "gpt-4o-mini") : undefined,
          key
            ? new OpenAiTtsProvider(
                key,
                process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
                process.env.OPENAI_TTS_VOICE ?? "alloy"
              )
            : undefined
        );
      }
    }
  ],
  exports: [AudioPipelineService]
})
export class AiModule {}
