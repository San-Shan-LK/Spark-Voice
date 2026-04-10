import { Module } from "@nestjs/common";
import { JwtAuthService } from "./jwt-auth";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SecurityService } from "./security.service";
import { EmailService } from "./email.service";

/** 提供 JWT 服务与鉴权接口。 */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    SecurityService,
    EmailService,
    {
      provide: JwtAuthService,
      useFactory: () => new JwtAuthService(process.env.JWT_SECRET ?? "sparkvoice-dev-secret")
    }
  ],
  exports: [JwtAuthService]
})
export class AuthModule {}
