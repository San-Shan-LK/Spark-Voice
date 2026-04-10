import { WS_EVENTS } from "@sparkvoice/shared";
import type { Socket } from "socket.io-client";

export interface WsClient {
  startSession: (payload: { sessionId: string; userId: string }) => void;
  stopSession: (payload: { sessionId: string }) => void;
  sendAudioChunk: (payload: {
    sessionId: string;
    chunkBase64: string;
    sequence: number;
    timestampMs: number;
  }) => void;
}

export function createWsClient(ws: Socket): WsClient {
  const send = (event: string, payload: unknown) => {
    ws.emit(event, payload);
  };

  return {
    startSession(payload) {
      send(WS_EVENTS.CLIENT_START_SESSION, payload);
    },
    stopSession(payload) {
      send(WS_EVENTS.CLIENT_STOP_SESSION, payload);
    },
    sendAudioChunk(payload) {
      send(WS_EVENTS.CLIENT_AUDIO_CHUNK, payload);
    }
  };
}
