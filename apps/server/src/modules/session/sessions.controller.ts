import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Query,
  UnauthorizedException
} from "@nestjs/common";
import { ERROR_CODES } from "@sparkvoice/shared";
import { incLabeled } from "../common/metrics";
import { JwtAuthService } from "../auth/jwt-auth";
import { RateLimiterService } from "../../infra/rate-limiter.service";
import { SessionsService } from "./sessions.service";

/** 会话历史查询入口（鉴权 + 限流 + 服务调用）。 */
@Controller("api/sessions")
export class SessionsController {
  constructor(
    private readonly jwt: JwtAuthService,
    private readonly rateLimiter: RateLimiterService,
    private readonly sessions: SessionsService
  ) {}

  @Get()
  async getSessions(@Headers("authorization") authorization?: string, @Query("limit") limitRaw = "20") {
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length).trim()
      : null;
    const user = token ? this.jwt.verifyToken(token) : null;
    if (!user) {
      incLabeled("sparkvoice_auth_failures_total", { channel: "http", reason: "bearer" });
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }

    const rate = await this.rateLimiter.hit(`http:sessions:${user.userId}`);
    if (!rate.allowed) {
      incLabeled("sparkvoice_rate_limited_total", { channel: "http", route: "/api/sessions" });
      throw new HttpException(
        { error: ERROR_CODES.RATE_LIMITED, retryAfterMs: rate.retryAfterMs },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const limit = Number(limitRaw || "20");
    return this.sessions.listSessions(user.userId, limit);
  }

  @Get(":sessionId")
  async getSessionDetail(
    @Headers("authorization") authorization?: string,
    @Param("sessionId") sessionId?: string
  ) {
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length).trim()
      : null;
    const user = token ? this.jwt.verifyToken(token) : null;
    if (!user) {
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }
    if (!sessionId) {
      throw new BadRequestException({ error: ERROR_CODES.BAD_MESSAGE });
    }
    const item = await this.sessions.getSessionDetail(user.userId, sessionId);
    if (!item) {
      throw new NotFoundException({ error: "SESSION_NOT_FOUND" });
    }
    return item;
  }
}
