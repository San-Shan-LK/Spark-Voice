import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { MetricsController } from "./metrics.controller";
import { HttpMetricsInterceptor } from "./http-metrics.interceptor";

/** 可观测模块：暴露 /metrics，并自动统计 HTTP 请求计数。 */
@Module({
  controllers: [MetricsController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: HttpMetricsInterceptor
    }
  ]
})
export class ObservabilityModule {}
