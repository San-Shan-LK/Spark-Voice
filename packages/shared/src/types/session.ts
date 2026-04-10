export interface StartSessionPayload {
  sessionId: string;
  userId: string;
  locale?: string;
}

export interface AudioChunkPayload {
  sessionId: string;
  chunkBase64: string;
  sequence: number;
  timestampMs: number;
}

export interface AsrPartialPayload {
  sessionId: string;
  text: string;
  isFinal: boolean;
}

export interface LlmDeltaPayload {
  sessionId: string;
  delta: string;
}

export interface TtsChunkPayload {
  sessionId: string;
  chunkBase64: string;
  mimeType?: string;
}

export interface SessionSummaryPayload {
  sessionId: string;
  summary: string;
  actionItems: string[];
}
