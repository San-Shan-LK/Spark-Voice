import OpenAI from "openai";
import type { AiProvider, ChatCompletionInput, ChatCompletionOutput } from "./ai-provider";

export class OpenAiAiProvider implements AiProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(apiKey: string, model: string) {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  async completeChat(input: ChatCompletionInput): Promise<ChatCompletionOutput> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: "system",
          content:
            "你是 SparkVoice 的语音助手，回答要简洁、专业，并尽量给出可执行建议。"
        },
        ...input.history,
        { role: "user", content: input.transcript }
      ],
      temperature: 0.4
    });

    return {
      text: completion.choices[0]?.message?.content ?? ""
    };
  }
}
