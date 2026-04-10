import { useCallback, useMemo, useRef, useState } from "react";

export interface AudioPlaybackChunk {
  chunkBase64: string;
  mimeType?: string;
}

export interface UseAudioPlaybackResult {
  isPlaying: boolean;
  enqueueChunk: (chunk: AudioPlaybackChunk) => Promise<void>;
  stopAll: () => void;
}

/** 播放层 Hook：维护顺序播放队列，并支持一键打断。 */
export function useAudioPlayback(): UseAudioPlaybackResult {
  const [isPlaying, setIsPlaying] = useState(false);
  const playbackChainRef = useRef<Promise<void>>(Promise.resolve());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const playOneChunk = useCallback(async (chunk: AudioPlaybackChunk) => {
    const mimeType = chunk.mimeType ?? "audio/mpeg";
    const dataUrl = `data:${mimeType};base64,${chunk.chunkBase64}`;
    const audio = new Audio(dataUrl);
    activeAudioRef.current = audio;
    setIsPlaying(true);

    await new Promise<void>((resolve) => {
      const finish = () => {
        audio.onended = null;
        audio.onerror = null;
        resolve();
      };
      audio.onended = finish;
      audio.onerror = finish;
      // 浏览器自动播放策略可能拦截，此时会快速结束当前片段。
      void audio.play().catch(finish);
    });

    activeAudioRef.current = null;
    setIsPlaying(false);
  }, []);

  const enqueueChunk = useCallback(
    async (chunk: AudioPlaybackChunk) => {
      if (!chunk.chunkBase64) return;
      playbackChainRef.current = playbackChainRef.current.then(() => playOneChunk(chunk));
      await playbackChainRef.current;
    },
    [playOneChunk]
  );

  const stopAll = useCallback(() => {
    // 立即打断当前播放，并重置队列为已完成状态。
    activeAudioRef.current?.pause();
    activeAudioRef.current = null;
    playbackChainRef.current = Promise.resolve();
    setIsPlaying(false);
  }, []);

  return useMemo(
    () => ({
      isPlaying,
      enqueueChunk,
      stopAll
    }),
    [isPlaying, enqueueChunk, stopAll]
  );
}
