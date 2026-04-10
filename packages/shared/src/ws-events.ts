export const WS_EVENTS = {
  CLIENT_START_SESSION: "client.start_session",
  CLIENT_AUDIO_CHUNK: "client.audio_chunk",
  CLIENT_STOP_SESSION: "client.stop_session",
  SERVER_ASR_PARTIAL: "server.asr_partial",
  SERVER_LLM_DELTA: "server.llm_delta",
  SERVER_TTS_CHUNK: "server.tts_chunk",
  SERVER_SESSION_SUMMARY: "server.session_summary",
  SERVER_ERROR: "server.error"
} as const;

export type WsEventName = (typeof WS_EVENTS)[keyof typeof WS_EVENTS];
