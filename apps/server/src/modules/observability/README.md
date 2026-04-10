# observability 模块

## 作用

- 暴露 Prometheus 指标接口 `/metrics`
- 通过全局拦截器统计 HTTP 请求指标

## 关键文件

- `observability.module.ts`
- `metrics.controller.ts`
- `http-metrics.interceptor.ts`
