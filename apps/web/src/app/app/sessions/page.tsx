"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "../../../lib/api";
import { authedFetch } from "../../../lib/authed-fetch";
import { clearTokens } from "../../../lib/auth-store";
import { AppShell } from "../../../components/app-shell";

interface SessionItem {
  sessionId: string;
  title: string | null;
  summary: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  messageCount: number;
}

export default function SessionsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userNickname, setUserNickname] = useState("");
  const [userAvatarUrl, setUserAvatarUrl] = useState("");
  const [items, setItems] = useState<SessionItem[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ended" | "active">("all");

  const logout = () => {
    clearTokens();
    router.replace("/login");
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      const meResponse = await authedFetch(`${API_BASE_URL}/api/auth/me`);
      if (meResponse.status === 401) {
        logout();
        return;
      }
      if (meResponse.ok) {
        const me = (await meResponse.json()) as {
          user: { email: string; nickname: string; avatarUrl: string };
        };
        setUserEmail(me.user.email);
        setUserNickname(me.user.nickname);
        setUserAvatarUrl(me.user.avatarUrl);
      }
      const response = await authedFetch(`${API_BASE_URL}/api/sessions?limit=30`);
      if (response.status === 401) {
        logout();
        return;
      }
      if (!response.ok) {
        setError("加载会话列表失败。");
        setLoading(false);
        return;
      }
      const result = (await response.json()) as { items: SessionItem[] };
      setItems(result.items ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <AppShell
      title="会话列表"
      userEmail={userEmail || "..."}
      userNickname={userNickname}
      userAvatarUrl={userAvatarUrl}
      onLogout={logout}
    >
      <section className="card">
        <div className="row">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索：摘要或会话ID"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "all" | "ended" | "active")}
          >
            <option value="all">全部状态</option>
            <option value="ended">已结束</option>
            <option value="active">进行中</option>
          </select>
        </div>
        {loading ? <p>加载中...</p> : null}
        {error ? <p className="error">{error}</p> : null}
        {!loading && !error ? (
          items.filter((item) => {
            const text = `${item.sessionId} ${item.summary ?? ""}`.toLowerCase();
            const statusMatch =
              statusFilter === "all" ||
              (statusFilter === "ended" ? Boolean(item.endedAt) : !item.endedAt);
            return text.includes(query.toLowerCase()) && statusMatch;
          }).length ? (
            <ul>
              {items
                .filter((item) => {
                  const text = `${item.sessionId} ${item.summary ?? ""}`.toLowerCase();
                  const statusMatch =
                    statusFilter === "all" ||
                    (statusFilter === "ended" ? Boolean(item.endedAt) : !item.endedAt);
                  return text.includes(query.toLowerCase()) && statusMatch;
                })
                .map((item) => (
                <li key={item.sessionId}>
                  {item.title ?? "新会话"} | {new Date(item.startedAt).toLocaleString()} |{" "}
                  {item.summary ?? "暂无总结"} | {item.endedAt ? "已结束" : "进行中"} | 消息{" "}
                  {item.messageCount} 条 | 时长{" "}
                  {item.durationMs ? `${Math.floor(item.durationMs / 1000)}s` : "进行中"}
                  {"  "}
                  <button onClick={() => router.push(`/app/sessions/${item.sessionId}`)}>查看详情</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">暂无匹配结果。</p>
          )
        ) : null}
      </section>
    </AppShell>
  );
}
