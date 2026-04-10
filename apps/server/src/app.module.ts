import { Module } from "@nestjs/common";
import { InfraModule } from "./infra/infra.module";
import { AuthModule } from "./modules/auth/auth.module";
import { AiModule } from "./modules/ai/ai.module";
import { SessionModule } from "./modules/session/session.module";
import { RealtimeModule } from "./modules/realtime/realtime.module";
import { HealthModule } from "./modules/health/health.module";
import { ObservabilityModule } from "./modules/observability/observability.module";
import { OpenApiModule } from "./modules/openapi/openapi.module";

/**
 * 根模块仅做“装配”职责：
 * 统一挂载基础设施、鉴权、会话、实时网关与可观测模块。
 */
@Module({
  imports: [
    InfraModule,
    AuthModule,
    AiModule,
    SessionModule,
    RealtimeModule,
    HealthModule,
    ObservabilityModule,
    OpenApiModule
  ]
})
export class AppModule {}
