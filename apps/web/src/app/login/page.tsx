"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "../../lib/api";
import { saveTokens } from "../../lib/auth-store";
import { TurnstileWidget } from "../../components/turnstile-widget";

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { userId: string; email: string; nickname: string; avatarUrl: string };
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);

  const submit = async (mode: "login" | "register") => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes("@")) {
      setError("请输入合法邮箱地址。");
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError("密码需至少8位，且包含字母和数字。");
      return;
    }
    if (!captchaToken) {
      setError("请完成人机验证。");
      return;
    }
    if (mode === "register" && !code.trim()) {
      setError("请先输入邮箱验证码。");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          nickname: nickname.trim() || undefined,
          avatarUrl: avatarUrl.trim() || undefined,
          code: mode === "register" ? code.trim() : undefined,
          captchaToken
        })
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        const errorCode = payload.error ?? "";
        if (errorCode === "INVALID_VERIFICATION_CODE") {
          setError("验证码无效或已过期，请重新发送。");
          return;
        }
        if (errorCode === "CAPTCHA_FAILED") {
          setError("人机验证失败，请重试。");
          return;
        }
        if (errorCode === "ACCOUNT_TEMP_LOCKED") {
          setError("登录失败次数过多，账号已临时锁定。");
          return;
        }
        setError(mode === "register" ? "注册失败，请检查信息后重试。" : "登录失败，账号或密码错误。");
        return;
      }
      const result = (await response.json()) as AuthResponse;
      saveTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken });
      router.replace("/app");
    } finally {
      setLoading(false);
    }
  };

  const sendRegisterCode = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes("@")) {
      setError("请先输入合法邮箱。");
      return;
    }
    if (!captchaToken) {
      setError("请先完成人机验证。");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/send-register-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, captchaToken })
      });
      if (!response.ok) {
        setError("验证码发送失败，请稍后再试。");
        return;
      }
      setCodeSent(true);
    } finally {
      setLoading(false);
    }
  };

  const onLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submit("login");
  };

  return (
    <main className="container">
      <h1>SparkVoice 登录</h1>
      <p className="hint">支持注册新账号并直接进入语音工作台。</p>
      <form className="auth-form" onSubmit={onLogin}>
        <label>
          邮箱
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
        </label>
        <label>
          密码
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="至少 6 位"
            required
          />
        </label>
        <label>
          昵称（注册可选）
          <input
            type="text"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="例如：小火花"
          />
        </label>
        <label>
          头像 URL（注册可选）
          <input
            type="url"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            placeholder="https://..."
          />
        </label>
        <TurnstileWidget onToken={setCaptchaToken} />
        <div className="row">
          <button type="button" onClick={sendRegisterCode} disabled={loading}>
            {loading ? "处理中..." : codeSent ? "重新发送验证码" : "发送邮箱验证码"}
          </button>
        </div>
        <label>
          邮箱验证码（注册时必填）
          <input
            type="text"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="6位验证码"
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <div className="row">
          <button type="submit" disabled={loading}>
            {loading ? "处理中..." : "登录"}
          </button>
          <button type="button" disabled={loading} onClick={() => void submit("register")}>
            {loading ? "处理中..." : "注册并登录"}
          </button>
        </div>
      </form>
    </main>
  );
}
