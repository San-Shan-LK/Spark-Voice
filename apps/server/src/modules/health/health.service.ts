import { Inject, Injectable } from "@nestjs/common";
import { SessionRepository } from "../session/session-repository";
import { SESSION_REPOSITORY } from "../../infra/infra.tokens";

/** 对外提供健康状态聚合（DB/AI/Cache）。 */
@Injectable()
export class HealthService {
  constructor(@Inject(SESSION_REPOSITORY) private readonly sessionRepository: SessionRepository | null) {}

  getHealth(): Record<string, string> {
    return {
      service: "sparkvoice-server",
      status: "ok",
      db: this.sessionRepository ? "enabled" : "disabled",
      ai: process.env.OPENAI_API_KEY ? "enabled" : "mock",
      cache: process.env.REDIS_URL ? "redis-configured" : "disabled"
    };
  }
}
