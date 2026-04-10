import { Injectable, OnModuleInit } from "@nestjs/common";
import { RedisBackedRateLimiter } from "../modules/common/redis-rate-limiter";

/** 限流服务：优先 Redis，自动回退内存限流。 */
@Injectable()
export class RateLimiterService implements OnModuleInit {
  private readonly limiter: RedisBackedRateLimiter;

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    const perMinute = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 120);
    this.limiter = new RedisBackedRateLimiter(redisUrl, perMinute, 60_000);
  }

  async onModuleInit(): Promise<void> {
    await this.limiter.connect();
  }

  hit(key: string): Promise<{ allowed: boolean; retryAfterMs: number }> {
    return this.limiter.hit(key);
  }
}
