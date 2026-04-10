import OpenAI from "openai";
import type { AsrProvider, TranscribeInput } from "./asr-provider";

export class OpenAiAsrProvider implements AsrProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(apiKey: string, model = "whisper-1") {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  async transcribe(input: TranscribeInput): Promise<string> {
    const audioBuffer = Buffer.from(input.chunkBase64, "base64");
    const file = await OpenAI.toFile(audioBuffer, "chunk.webm", {
      type: input.mimeType ?? "audio/webm"
    });

    const result = await this.client.audio.transcriptions.create({
      file,
      model: this.model
    });

    return result.text ?? "";
  }
}
