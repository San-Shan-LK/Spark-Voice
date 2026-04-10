import { Global, Module } from "@nestjs/common";
import { Pool } from "pg";
import { SessionRepository } from "../modules/session/session-repository";
import { SessionCacheService } from "../modules/session/session-cache";
import { RateLimiterService } from "./rate-limiter.service";
import { SESSION_REPOSITORY, USER_REPOSITORY } from "./infra.tokens";
import { InMemoryUserRepository, PgUserRepository, type UserRepository } from "../modules/auth/user-repository";

/**
 * 全局基础设施模块：
 * - Redis 限流服务
 * - Redis 会话缓存服务
 * - PostgreSQL Repository（可选，未配置时注入 null）
 */
@Global()
@Module({
  providers: [
    RateLimiterService,
    {
      provide: SessionCacheService,
      useFactory: async () => {
        const cache = new SessionCacheService(process.env.REDIS_URL);
        await cache.connect();
        return cache;
      }
    },
    {
      provide: SESSION_REPOSITORY,
      useFactory: async (): Promise<SessionRepository | null> => {
        const url = process.env.POSTGRES_URL;
        if (!url) return null;
        const pool = new Pool({
          connectionString: url,
          max: 10,
          idleTimeoutMillis: 30_000
        });
        const repo = new SessionRepository(pool);
        await repo.initSchema();
        return repo;
      }
    },
    {
      provide: USER_REPOSITORY,
      useFactory: async (): Promise<UserRepository> => {
        const url = process.env.POSTGRES_URL;
        if (!url) {
          const repo = new InMemoryUserRepository();
          await repo.initSchema();
          return repo;
        }
        const pool = new Pool({
          connectionString: url,
          max: 10,
          idleTimeoutMillis: 30_000
        });
        const repo = new PgUserRepository(pool);
        await repo.initSchema();
        return repo;
      }
    }
  ],
  exports: [RateLimiterService, SessionCacheService, SESSION_REPOSITORY, USER_REPOSITORY]
})
export class InfraModule {}
