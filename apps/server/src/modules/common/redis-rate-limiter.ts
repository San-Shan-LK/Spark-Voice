import { createClient, type RedisClientType } from "redis";
import { InMemoryRateLimiter } from "./rate-limiter";

export class RedisBackedRateLimiter {
  private readonly fallback: InMemoryRateLimiter;
  private readonly redis?: RedisClientType;
  private connected = false;

  constructor(
    redisUrl: string | undefined,
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {
    this.fallback = new InMemoryRateLimiter(maxRequests, windowMs);
    if (redisUrl) {
      this.redis = createClient({ url: redisUrl });
      this.redis.on("error", () => {
        this.connected = false;
      });
    }
  }

  async connect(): Promise<void> {
    if (!this.redis) return;
    await this.redis.connect();
    this.connected = true;
  }

  async hit(key: string): Promise<{ allowed: boolean; retryAfterMs: number }> {
    if (!this.redis || !this.connected) {
      return this.fallback.hit(key);
    }
    const now = Date.now();
    const windowKey = `ratelimit:${key}`;
    const result = await this.redis.multi().incr(windowKey).pTTL(windowKey).exec();
    const count = Number(result?.[0] ?? 0);
    let ttlMs = Number(result?.[1] ?? -1);

    if (ttlMs < 0) {
      await this.redis.pExpire(windowKey, this.windowMs);
      ttlMs = this.windowMs;
    }

    if (count <= this.maxRequests) {
      return { allowed: true, retryAfterMs: 0 };
    }
    return { allowed: false, retryAfterMs: Math.max(ttlMs, 1) };
  }
}
