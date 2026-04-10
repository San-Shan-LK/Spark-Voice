"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { WS_EVENTS } from "@sparkvoice/shared";
import { createWsClient } from "../../services/ws/create-ws-client";
import { useAudioSession } from "../../features/audio/use-audio-session";
import { useAudioPlayback } from "../../features/audio/use-audio-playback";
import { API_BASE_URL } from "../../lib/api";
import { clearTokens, readAccessToken } from "../../lib/auth-store";
import { authedFetch } from "../../lib/authed-fetch";
import { AppShell } from "../../components/app-shell";

type LogLine = string;

interface SessionItem {
  sessionId: string;
  title: string | null;
  summary: string | null;
  startedAt: string;
  durationMs: number | null;
  messageCount: number;
}

export default function AppPage() {
  const router = useRouter();
  const wsRef = useRef<Socket | null>(null);
  const sequenceRef = useRef(0);
  const sessionId = useMemo(() => crypto.randomUUID(), []);
  const tokenRef = useRef<string>("");
  const [status, setStatus] = useState("idle");
  const [statusHint, setStatusHint] = useState("未连接");
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [userEmail, setUserEmail] = useState("");
  const [userNickname, setUserNickname] = useState("");
  const [userAvatarUrl, setUserAvatarUrl] = useState("");
  const [history, setHistory] = useState<SessionItem[]>([]);
  const { isRecording, startRecording, stopRecording } = useAudioSession();
  const { isPlaying, enqueueChunk, stopAll } = useAudioPlayback();

  const appendLog = (line: string) => setLogs((prev) => [...prev, line]);

  useEffect(() => {
    tokenRef.current = readAccessToken();
    if (!tokenRef.current) {
      router.replace("/login");
      return;
    }
    void (async () => {
      const meResponse = await authedFetch(`${API_BASE_URL}/api/auth/me`);
      if (!meResponse.ok) {
        clearTokens();
        router.replace("/login");
        return;
      }
      const me = (await meResponse.json()) as {
        user: { email: string; nickname: string; avatarUrl: string };
      };
      setUserEmail(me.user.email);
      setUserNickname(me.user.nickname);
      setUserAvatarUrl(me.user.avatarUrl);
      void loadSessions();
    })();
  }, [router]);

  const loadSessions = async () => {
    const response = await authedFetch(`${API_BASE_URL}/api/sessions?limit=10`);
    if (!response.ok) {
      appendLog("拉取历史会话失败。");
      return;
    }
    const result = (await response.json()) as { items: SessionItem[] };
    setHistory(result.items ?? []);
  };

  const connect = () => {
    tokenRef.current = readAccessToken();
    if (wsRef.current?.connected || !tokenRef.current) return;
    setStatus("connecting");
    setStatusHint("正在连接...");
    const ws = io(API_BASE_URL, {
      path: "/ws",
      transports: ["websocket"],
      query: { token: tokenRef.current }
    });
    wsRef.current = ws;

    ws.on("connect", () => {
      setStatus("connected");
      setStatusHint("连接成功");
      appendLog("WS connected.");
      createWsClient(ws).startSession({ sessionId, userId: userEmail || "unknown-user" });
      appendLog(`Sent ${WS_EVENTS.CLIENT_START_SESSION}.`);
    });

    ws.onAny((eventName, payload) => {
      if (eventName === WS_EVENTS.SERVER_TTS_CHUNK && payload?.chunkBase64) {
        void enqueueChunk({
          chunkBase64: payload.chunkBase64 as string,
          mimeType: payload.mimeType as string | undefined
        });
      }
      appendLog(`Recv ${eventName}: ${JSON.stringify(payload)}`);
    });

    ws.on("connect_error", () => {
      setStatus("error");
      setStatusHint("连接失败，请重试");
      appendLog("WS error.");
    });

    ws.on("disconnect", () => {
      setStatus("closed");
      setStatusHint("连接已断开");
      appendLog("WS closed.");
    });

    ws.io.on("reconnect_attempt", () => {
      setStatusHint("正在重连...");
    });
  };

  const startMicStreaming = async () => {
    if (!wsRef.current?.connected) {
      appendLog("请先连接 WebSocket。");
      return;
    }
    await startRecording(({ chunkBase64, timestampMs }) => {
      if (!wsRef.current?.connected) return;
      sequenceRef.current += 1;
      createWsClient(wsRef.current).sendAudioChunk({
        sessionId,
        chunkBase64,
        sequence: sequenceRef.current,
        timestampMs
      });
    });
    appendLog("麦克风采集已启动。");
  };

  const stopMicStreaming = () => {
    stopRecording();
    appendLog("麦克风采集已停止。");
  };

  const stopSession = () => {
    if (!wsRef.current?.connected) return;
    createWsClient(wsRef.current).stopSession({ sessionId });
    appendLog(`Sent ${WS_EVENTS.CLIENT_STOP_SESSION}.`);
    void loadSessions();
  };

  const logout = () => {
    stopAll();
    wsRef.current?.disconnect();
    wsRef.current = null;
    clearTokens();
    router.replace("/login");
  };

  return (
    <AppShell
      title="SparkVoice 工作台"
      userEmail={userEmail || "..."}
      userNickname={userNickname}
      userAvatarUrl={userAvatarUrl}
      onLogout={logout}
    >
      <section className="card">
      <p>Status: {status}（{statusHint}）</p>
      <p>Mic: {isRecording ? "recording" : "idle"} | Playback: {isPlaying ? "playing" : "idle"}</p>
      <div className="row">
        <button onClick={connect}>连接并开始会话</button>
        <button onClick={startMicStreaming}>开始麦克风</button>
        <button onClick={stopMicStreaming}>停止麦克风</button>
        <button onClick={stopSession}>结束会话</button>
        <button onClick={stopAll}>中断播放</button>
      </div>
      </section>
      <section className="card">
      <h3>历史会话</h3>
      {history.length ? (
        <ul>
          {history.slice(0, 5).map((item) => (
            <li key={item.sessionId}>
              {item.title ?? "新会话"} | {new Date(item.startedAt).toLocaleString()} | {item.summary ?? "暂无总结"} |
              消息 {item.messageCount} 条 | 时长{" "}
              {item.durationMs ? `${Math.floor(item.durationMs / 1000)}s` : "进行中"}
              {"  "}
              <button onClick={() => router.push(`/app/sessions/${item.sessionId}`)}>查看详情</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">暂无会话记录，先开始一次语音会话吧。</p>
      )}
      </section>
      <pre>{logs.join("\n") || "No logs yet."}</pre>
    </AppShell>
  );
}
