"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: { sitekey: string; callback: (token: string) => void }) => void;
    };
  }
}

interface TurnstileWidgetProps {
  onToken: (token: string) => void;
}

export function TurnstileWidget({ onToken }: TurnstileWidgetProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  useEffect(() => {
    if (!siteKey || !ref.current || !window.turnstile) return;
    // 渲染 Cloudflare Turnstile，成功后回传 token 给登录/注册请求。
    window.turnstile.render(ref.current, {
      sitekey: siteKey,
      callback: onToken
    });
  }, [onToken, siteKey]);

  if (!siteKey) {
    return <p className="hint">未配置人机验证站点 key（开发模式可继续）。</p>;
  }

  return <div ref={ref} />;
}
