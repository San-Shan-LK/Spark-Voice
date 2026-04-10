import "reflect-metadata";
import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ServerMetaService } from "./modules/health/server-meta.service";
import { log } from "./modules/common/logger";

function validateSecurityConfig(): void {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const jwtSecret = process.env.JWT_SECRET ?? "";
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY ?? "";
  const captchaBypass = (process.env.CAPTCHA_BYPASS ?? "false") === "true";
  const resendApiKey = process.env.RESEND_API_KEY ?? "";
  const smtpHost = process.env.SMTP_HOST ?? "";
  const authFromEmail = process.env.AUTH_FROM_EMAIL ?? "";
  const redisUrl = process.env.REDIS_URL ?? "";

  if (nodeEnv === "production") {
    // 生产环境必须配置强 JWT 密钥，避免默认密钥泄漏导致 token 可伪造。
    if (!jwtSecret || jwtSecret === "sparkvoice-dev-secret" || jwtSecret.length < 24) {
      throw new Error("SECURITY_CONFIG_INVALID: JWT_SECRET must be strong in production");
    }
    // 生产环境必须启用 Turnstile 服务端密钥，不允许绕过人机验证。
    if (!turnstileSecret) {
      throw new Error("SECURITY_CONFIG_INVALID: TURNSTILE_SECRET_KEY is required in production");
    }
    if (captchaBypass) {
      throw new Error("SECURITY_CONFIG_INVALID: CAPTCHA_BYPASS must be false in production");
    }
    // 生产环境要求至少配置一种真实邮件通道，用于发送验证码。
    if (!resendApiKey && !smtpHost) {
      throw new Error("SECURITY_CONFIG_INVALID: RESEND_API_KEY or SMTP_HOST is required in production");
    }
    if (!authFromEmail) {
      throw new Error("SECURITY_CONFIG_INVALID: AUTH_FROM_EMAIL is required in production");
    }
    // 多实例/重启场景下验证码与限流一致性依赖 Redis。
    if (!redisUrl) {
      throw new Error("SECURITY_CONFIG_INVALID: REDIS_URL is required in production");
    }
  }
}

/**
 * 应用启动入口：
 * 1) 创建 Nest 应用
 * 2) 监听端口
 * 3) 输出启动元信息，方便联调与排障
 */
async function bootstrap(): Promise<void> {
  validateSecurityConfig();
  const app = await NestFactory.create(AppModule, {
    cors: true
  });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);

  log("info", "server_bootstrap_ready", {
    aiMode: process.env.OPENAI_API_KEY ? "openai-enabled (asr+llm+tts)" : "mock-fallback",
    dbMode: process.env.POSTGRES_URL ? "postgres-enabled" : "memory-only",
    rateLimitPerMinute: process.env.RATE_LIMIT_PER_MINUTE ?? "120"
  });

  const meta = app.get(ServerMetaService);
  log("info", "server_started", meta.getServerMeta(port));
}

bootstrap().catch((error) => {
  log("error", "bootstrap_failed", {
    error: error instanceof Error ? error.message : "unknown_error"
  });
  process.exit(1);
});
