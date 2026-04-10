import { Injectable, OnModuleInit } from "@nestjs/common";
import { createHash, randomInt } from "node:crypto";
import { createClient, type RedisClientType } from "redis";
import { log } from "../common/logger";
import { EmailService } from "./email.service";

interface VerificationRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
}

interface LoginFailureRecord {
  count: number;
  lockUntil: number;
}

@Injectable()
export class SecurityService implements OnModuleInit {
  private readonly registerCodeMap = new Map<string, VerificationRecord>();
  private readonly loginFailureMap = new Map<string, LoginFailureRecord>();
  private readonly registerCodeAttemptMap = new Map<string, number>();
  private readonly registerCodeCooldownMap = new Map<string, number>();
  private readonly redis?: RedisClientType;
  private redisConnected = false;

  private readonly codeTtlMs = 10 * 60 * 1000;
  private readonly loginLockThreshold = 5;
  private readonly loginLockMs = 15 * 60 * 1000;
  private readonly turnstileSecret = process.env.TURNSTILE_SECRET_KEY ?? "";
  private readonly captchaBypassEnabled = (process.env.CAPTCHA_BYPASS ?? "false") === "true";
  private readonly nodeEnv = process.env.NODE_ENV ?? "development";
  private readonly verifyMaxAttempts = 6;
  private readonly sendCooldownMs = 60_000;

  constructor(private readonly emailService: EmailService) {
    if (process.env.REDIS_URL) {
      this.redis = createClient({ url: process.env.REDIS_URL });
      this.redis.on("error", () => {
        this.redisConnected = false;
      });
    }
  }

  async init(): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.connect();
      this.redisConnected = true;
    } catch {
      this.redisConnected = false;
    }
  }

  async onModuleInit(): Promise<void> {
    await this.init();
  }

  // 发送验证码：当前默认通过日志输出，便于本地开发验证流程。
  async issueRegisterCode(email: string): Promise<void> {
    const cooldownUntil = this.registerCodeCooldownMap.get(email) ?? 0;
    if (Date.now() < cooldownUntil) {
      throw new Error("VERIFICATION_CODE_COOLDOWN");
    }

    const code = String(randomInt(100000, 1000000));
    const codeHash = this.hashCode(code);
    const expiresAt = Date.now() + this.codeTtlMs;

    // Redis 可用时优先持久化验证码，避免多实例部署时验证码不一致。
    if (this.redis && this.redisConnected) {
      await this.redis.set(`register:code:${email}`, JSON.stringify({ codeHash, expiresAt }), {
        PX: this.codeTtlMs
      });
      await this.redis.set(`register:attempt:${email}`, "0", { PX: this.codeTtlMs });
    }

    this.registerCodeMap.set(email, {
      email,
      codeHash,
      expiresAt
    });
    this.registerCodeAttemptMap.set(email, 0);
    this.registerCodeCooldownMap.set(email, Date.now() + this.sendCooldownMs);

    await this.emailService.sendVerificationCode(email, code);
    log("info", "register_code_issued", { email, ttlMs: this.codeTtlMs });
  }

  async verifyRegisterCode(email: string, code: string): Promise<boolean> {
    let redisPayload: { codeHash: string; expiresAt: number } | null = null;
    if (this.redis && this.redisConnected) {
      const raw = await this.redis.get(`register:code:${email}`);
      if (raw) {
        redisPayload = JSON.parse(raw) as { codeHash: string; expiresAt: number };
      }
    }

    const record = this.registerCodeMap.get(email);
    const source = redisPayload
      ? { codeHash: redisPayload.codeHash, expiresAt: redisPayload.expiresAt }
      : record;
    if (!source) return false;
    if (Date.now() > source.expiresAt) {
      this.registerCodeMap.delete(email);
      this.registerCodeAttemptMap.delete(email);
      if (this.redis && this.redisConnected) {
        await this.redis.del([`register:code:${email}`, `register:attempt:${email}`]);
      }
      return false;
    }

    const attempts = (this.registerCodeAttemptMap.get(email) ?? 0) + 1;
    this.registerCodeAttemptMap.set(email, attempts);
    if (this.redis && this.redisConnected) {
      const redisAttempts = await this.redis.incr(`register:attempt:${email}`);
      if (redisAttempts > this.verifyMaxAttempts) {
        await this.redis.del([`register:code:${email}`, `register:attempt:${email}`]);
        this.registerCodeMap.delete(email);
        this.registerCodeAttemptMap.delete(email);
        return false;
      }
    } else if (attempts > this.verifyMaxAttempts) {
      this.registerCodeMap.delete(email);
      this.registerCodeAttemptMap.delete(email);
      return false;
    }

    const ok = this.hashCode(code) === source.codeHash;
    if (ok) {
      this.registerCodeMap.delete(email);
      this.registerCodeAttemptMap.delete(email);
      if (this.redis && this.redisConnected) {
        await this.redis.del([`register:code:${email}`, `register:attempt:${email}`]);
      }
    }
    return ok;
  }

  isLoginLocked(key: string): { locked: boolean; retryAfterMs: number } {
    const record = this.loginFailureMap.get(key);
    if (!record) return { locked: false, retryAfterMs: 0 };
    if (Date.now() > record.lockUntil) {
      this.loginFailureMap.delete(key);
      return { locked: false, retryAfterMs: 0 };
    }
    return { locked: true, retryAfterMs: Math.max(record.lockUntil - Date.now(), 1) };
  }

  recordLoginFailure(key: string): void {
    const prev = this.loginFailureMap.get(key) ?? { count: 0, lockUntil: 0 };
    const count = prev.count + 1;
    const lockUntil = count >= this.loginLockThreshold ? Date.now() + this.loginLockMs : 0;
    this.loginFailureMap.set(key, { count, lockUntil });
  }

  clearLoginFailure(key: string): void {
    this.loginFailureMap.delete(key);
  }

  async verifyCaptcha(captchaToken: string, remoteIp?: string): Promise<boolean> {
    // 仅允许非生产环境通过 CAPTCHA_BYPASS 跳过验证，避免测试阻塞。
    if (this.nodeEnv !== "production" && this.captchaBypassEnabled) return true;
    if (!this.turnstileSecret) return false;
    if (!captchaToken) return false;

    const body = new URLSearchParams();
    body.set("secret", this.turnstileSecret);
    body.set("response", captchaToken);
    if (remoteIp) body.set("remoteip", remoteIp);

    try {
      const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
      });
      if (!response.ok) return false;
      const data = (await response.json()) as { success?: boolean };
      return Boolean(data.success);
    } catch {
      return false;
    }
  }

  private hashCode(code: string): string {
    return createHash("sha256").update(code).digest("hex");
  }

  hasProductionMailerConfig(): boolean {
    return this.emailService.hasProductionMailerConfig();
  }
}
