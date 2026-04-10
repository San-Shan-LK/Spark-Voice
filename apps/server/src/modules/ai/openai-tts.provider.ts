import OpenAI from "openai";
import type { SynthesizeOutput, TtsProvider } from "./tts-provider";

export class OpenAiTtsProvider implements TtsProvider {
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly voice: string;

  constructor(apiKey: string, model: string, voice = "alloy") {
    this.client = new OpenAI({ apiKey });
    this.model = model;
    this.voice = voice;
  }

  async synthesize(input: { text: string }): Promise<SynthesizeOutput> {
    const response = await this.client.audio.speech.create({
      model: this.model,
      voice: this.voice as "alloy",
      input: input.text,
      response_format: "mp3"
    });

    const audioBuffer = Buffer.from(await response.arrayBuffer());
    return {
      chunkBase64: audioBuffer.toString("base64"),
      mimeType: "audio/mpeg"
    };
  }
}
