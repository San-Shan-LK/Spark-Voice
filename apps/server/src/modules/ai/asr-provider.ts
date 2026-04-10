export interface TranscribeInput {
  chunkBase64: string;
  mimeType?: string;
}

export interface AsrProvider {
  transcribe(input: TranscribeInput): Promise<string>;
}
