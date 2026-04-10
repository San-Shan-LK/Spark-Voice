import { useCallback, useMemo, useRef, useState } from "react";

export interface AudioChunkEvent {
  chunkBase64: string;
  timestampMs: number;
}

export interface UseAudioSessionResult {
  isRecording: boolean;
  startRecording: (onChunk: (event: AudioChunkEvent) => void) => Promise<void>;
  stopRecording: () => void;
}

/** 采集层 Hook：负责麦克风权限、分片采集与资源释放。 */
export function useAudioSession(): UseAudioSessionResult {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = useCallback(async (onChunk: (event: AudioChunkEvent) => void) => {
    if (isRecording) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;

    // 每个分片转换成 base64，后续可直接走 WebSocket 上送后端。
    recorder.ondataavailable = async (event) => {
      if (!event.data || event.data.size === 0) return;
      const arrayBuffer = await event.data.arrayBuffer();
      const binary = String.fromCharCode(...new Uint8Array(arrayBuffer));
      onChunk({
        chunkBase64: btoa(binary),
        timestampMs: Date.now()
      });
    };

    recorder.start(500);
    setIsRecording(true);
  }, [isRecording]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    // 停止所有 track，避免麦克风资源占用和内存泄漏。
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setIsRecording(false);
  }, []);

  return useMemo(
    () => ({
      isRecording,
      startRecording,
      stopRecording
    }),
    [isRecording, startRecording, stopRecording]
  );
}
