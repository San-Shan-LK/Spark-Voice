import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Post,
  Query,
  Req,
  UnauthorizedException
} from "@nestjs/common";
import { ERROR_CODES } from "@sparkvoice/shared";
import { incLabeled } from "../common/metrics";
import { JwtAuthService } from "./jwt-auth";
import { AuthService } from "./auth.service";
import { SecurityService } from "./security.service";
import { RateLimiterService } from "../../infra/rate-limiter.service";
import { log } from "../common/logger";

/**
 * 鉴权接口：
 * - demo-token: 开发环境快速拿 access/refresh token
 * - refresh: 使用 refreshToken 换新 accessToken
 */
@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly jwt: JwtAuthService,
    private readonly authService: AuthService,
    private readonly security: SecurityService,
    private readonly rateLimiter: RateLimiterService
  ) {}

  @Get("demo-token")
  getDemoToken(@Query("userId") userId = "demo-user") {
    if ((process.env.NODE_ENV ?? "development") === "production") {
      throw new UnauthorizedException({ error: "DEMO_TOKEN_DISABLED_IN_PRODUCTION" });
    }
    return {
      accessToken: this.jwt.issueAccessToken(userId),
      refreshToken: this.jwt.issueRefreshToken(userId),
      userId,
      expiresIn: "30m"
    };
  }

  @Post("refresh")
  async refreshToken(
    @Body() body: { refreshToken?: string },
    @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> }
  ) {
    const ip = this.clientIp(req);
    await this.guardRateLimit(`auth:refresh:ip:${ip}`);
    const authUser = this.jwt.verifyRefreshToken(body?.refreshToken ?? "");
    if (!authUser) {
      incLabeled("sparkvoice_auth_failures_total", { channel: "http", reason: "refresh" });
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }
    return {
      accessToken: this.jwt.issueAccessToken(authUser.userId),
      expiresIn: "30m"
    };
  }

  @Post("send-register-code")
  async sendRegisterCode(
    @Body() body: { email?: string; captchaToken?: string },
    @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> }
  ) {
    const email = (body?.email ?? "").trim().toLowerCase();
    const ip = this.clientIp(req);
    await this.guardRateLimit(`auth:send-code:ip:${ip}`);
    await this.guardRateLimit(`auth:send-code:email:${email}`);
    const captchaOk = await this.security.verifyCaptcha(body?.captchaToken ?? "", ip);
    if (!captchaOk) {
      throw new BadRequestException({ error: "CAPTCHA_FAILED" });
    }
    try {
      await this.security.issueRegisterCode(email);
    } catch (error) {
      if (error instanceof Error && error.message === "VERIFICATION_CODE_COOLDOWN") {
        throw new HttpException(
          { error: "VERIFICATION_CODE_COOLDOWN", retryAfterMs: 60_000 },
          HttpStatus.TOO_MANY_REQUESTS
        );
      }
      throw new HttpException({ error: "SEND_CODE_FAILED" }, HttpStatus.BAD_GATEWAY);
    }
    return { ok: true, message: "验证码已发送（开发环境可在后端日志查看）。" };
  }

  @Post("register")
  async register(
    @Body()
    body: {
      email?: string;
      password?: string;
      code?: string;
      captchaToken?: string;
      nickname?: string;
      avatarUrl?: string;
    },
    @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> }
  ) {
    const email = (body?.email ?? "").trim().toLowerCase();
    const ip = this.clientIp(req);
    await this.guardRateLimit(`auth:register:ip:${ip}`);
    await this.guardRateLimit(`auth:register:email:${email}`);
    const captchaOk = await this.security.verifyCaptcha(body?.captchaToken ?? "", ip);
    if (!captchaOk) {
      throw new BadRequestException({ error: "CAPTCHA_FAILED" });
    }
    const codeOk = await this.security.verifyRegisterCode(email, body?.code ?? "");
    if (!codeOk) {
      throw new BadRequestException({ error: "INVALID_VERIFICATION_CODE" });
    }
    try {
      const authUser = await this.authService.register({
        email,
        password: body?.password ?? "",
        nickname: body?.nickname,
        avatarUrl: body?.avatarUrl
      });
      return {
        accessToken: this.jwt.issueAccessToken(authUser.userId),
        refreshToken: this.jwt.issueRefreshToken(authUser.userId),
        user: authUser,
        expiresIn: "30m"
      };
    } catch (error) {
      if (error instanceof Error && error.message === "EMAIL_EXISTS") {
        throw new BadRequestException({ error: "EMAIL_EXISTS" });
      }
      throw new BadRequestException({ error: ERROR_CODES.BAD_MESSAGE });
    }
  }

  @Post("login")
  async login(
    @Body() body: { email?: string; password?: string; captchaToken?: string },
    @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined> }
  ) {
    const email = (body?.email ?? "").trim().toLowerCase();
    const ip = this.clientIp(req);
    await this.guardRateLimit(`auth:login:ip:${ip}`);
    await this.guardRateLimit(`auth:login:email:${email}`);
    const captchaOk = await this.security.verifyCaptcha(body?.captchaToken ?? "", ip);
    if (!captchaOk) {
      throw new BadRequestException({ error: "CAPTCHA_FAILED" });
    }
    const lockKey = `login-lock:${email}:${ip}`;
    const lockStatus = this.security.isLoginLocked(lockKey);
    if (lockStatus.locked) {
      throw new HttpException(
        { error: "ACCOUNT_TEMP_LOCKED", retryAfterMs: lockStatus.retryAfterMs },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const authUser = await this.authService.login({
      email,
      password: body?.password ?? ""
    });
    if (!authUser) {
      this.security.recordLoginFailure(lockKey);
      incLabeled("sparkvoice_auth_failures_total", { channel: "http", reason: "login" });
      log("warn", "login_failed", { email, ip });
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }
    this.security.clearLoginFailure(lockKey);
    return {
      accessToken: this.jwt.issueAccessToken(authUser.userId),
      refreshToken: this.jwt.issueRefreshToken(authUser.userId),
      user: authUser,
      expiresIn: "30m"
    };
  }

  @Get("me")
  async me(@Headers("authorization") authorization?: string) {
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice("Bearer ".length).trim()
      : "";
    const authUser = this.jwt.verifyToken(token);
    if (!authUser) {
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }
    const user = await this.authService.me(authUser.userId);
    if (!user) {
      throw new UnauthorizedException({ error: ERROR_CODES.UNAUTHORIZED });
    }
    return { user };
  }

  private clientIp(req: { ip?: string; headers: Record<string, string | string[] | undefined> }): string {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
    return req.ip || "unknown-ip";
  }

  private async guardRateLimit(key: string): Promise<void> {
    const rate = await this.rateLimiter.hit(key);
    if (!rate.allowed) {
      throw new HttpException(
        { error: ERROR_CODES.RATE_LIMITED, retryAfterMs: rate.retryAfterMs },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }
}
