"use client";

import Link from "next/link";
import type { ReactNode } from "react";

interface AppShellProps {
  title: string;
  userEmail?: string;
  userNickname?: string;
  userAvatarUrl?: string;
  onLogout?: () => void;
  children: ReactNode;
}

export function AppShell({
  title,
  userEmail,
  userNickname,
  userAvatarUrl,
  onLogout,
  children
}: AppShellProps) {
  return (
    <main className="container">
      <header className="app-header">
        <div>
          <h1>{title}</h1>
          {userNickname ? <p className="hint">昵称：{userNickname}</p> : null}
          {userEmail ? <p className="hint">当前用户：{userEmail}</p> : null}
        </div>
        {userAvatarUrl ? <img src={userAvatarUrl} alt="avatar" className="avatar" /> : null}
        <div className="row">
          <Link href="/app">
            <button type="button">工作台</button>
          </Link>
          <Link href="/app/sessions">
            <button type="button">会话列表</button>
          </Link>
          {onLogout ? (
            <button type="button" onClick={onLogout}>
              退出登录
            </button>
          ) : null}
        </div>
      </header>
      {children}
    </main>
  );
}
