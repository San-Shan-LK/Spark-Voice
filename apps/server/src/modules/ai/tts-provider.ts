export interface SynthesizeInput {
  text: string;
}

export interface SynthesizeOutput {
  chunkBase64: string;
  mimeType: string;
}

export interface TtsProvider {
  synthesize(input: SynthesizeInput): Promise<SynthesizeOutput>;
}
