import { Module } from "@nestjs/common";
import { HealthService } from "./health.service";
import { HealthController } from "./health.controller";
import { ServerMetaService } from "./server-meta.service";

/** 健康与启动元信息模块。 */
@Module({
  controllers: [HealthController],
  providers: [HealthService, ServerMetaService],
  exports: [ServerMetaService]
})
export class HealthModule {}
