"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { API_BASE_URL } from "../../../../lib/api";
import { authedFetch } from "../../../../lib/authed-fetch";
import { clearTokens } from "../../../../lib/auth-store";
import { AppShell } from "../../../../components/app-shell";

interface SessionMessage {
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
}

interface SessionDetail {
  sessionId: string;
  title: string | null;
  durationMs: number | null;
  messageCount: number;
  summary: string | null;
  actionItems: string[];
  messages: SessionMessage[];
}

export default function SessionDetailPage() {
  const router = useRouter();
  const params = useParams<{ sessionId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<SessionDetail | null>(null);

  useEffect(() => {
    const sessionId = params?.sessionId;
    if (!sessionId) return;
    void (async () => {
      setLoading(true);
      setError("");
      const response = await authedFetch(`${API_BASE_URL}/api/sessions/${sessionId}`);
      if (response.status === 401) {
        clearTokens();
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        setError("会话详情加载失败。");
        setLoading(false);
        return;
      }
      const result = (await response.json()) as { item: SessionDetail };
      setDetail(result.item);
      setLoading(false);
    })();
  }, [params, router]);

  return (
    <AppShell title="会话详情">
      <section className="card">
        <div className="row">
          <button onClick={() => router.push("/app")}>返回工作台</button>
          <button onClick={() => router.push("/app/sessions")}>返回会话列表</button>
        </div>
      {loading ? <p>加载中...</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {!loading && detail ? (
        <>
          <h3>{detail.title ?? "新会话"}</h3>
          <p className="hint">会话ID：{detail.sessionId}</p>
          <p className="hint">
            消息：{detail.messageCount} 条 | 时长：{detail.durationMs ? `${Math.floor(detail.durationMs / 1000)}s` : "进行中"}
          </p>
          <h3>摘要</h3>
          <p>{detail.summary ?? "暂无摘要"}</p>
          <h3>行动项</h3>
          <ul>
            {detail.actionItems.length ? (
              detail.actionItems.map((item) => <li key={item}>{item}</li>)
            ) : (
              <li>暂无行动项</li>
            )}
          </ul>
          <h3>消息记录</h3>
          {detail.messages.length ? (
            <ul className="message-list">
              {detail.messages.map((msg, idx) => (
                <li key={`${msg.createdAt}-${idx}`} className={`message-item role-${msg.role}`}>
                  <p className="message-meta">
                    {msg.role.toUpperCase()} · {new Date(msg.createdAt).toLocaleString()}
                  </p>
                  <p>{msg.content}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">暂无消息记录。</p>
          )}
        </>
      ) : null}
      </section>
    </AppShell>
  );
}
