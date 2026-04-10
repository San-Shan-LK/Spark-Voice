# v0.7 扩展与可观测增强

## 新增能力

- Redis 分布式限流（不可用时自动回退内存限流）
- Access/Refresh 双 token 机制
- 统一错误码常量（共享包输出）
- Prometheus metrics 端点

## 鉴权接口

- `GET /api/auth/demo-token?userId=demo-user`
  - 返回：`accessToken`、`refreshToken`
- `POST /api/auth/refresh`
  - body: `{ "refreshToken": "..." }`
  - 返回：新的 `accessToken`

## Metrics

- 端点：`GET /metrics`
- 指标：
  - `sparkvoice_http_requests_total`
  - `sparkvoice_ws_messages_total`
  - `sparkvoice_ws_errors_total`
  - `sparkvoice_auth_failures_total`
  - `sparkvoice_rate_limited_total`

## 错误码

统一定义在 `packages/shared/src/error-codes.ts`：

- `UNAUTHORIZED`
- `FORBIDDEN`
- `RATE_LIMITED`
- `BAD_MESSAGE`
- `NOT_FOUND`

## 生产建议

- 线上务必配置 `REDIS_URL`，启用多实例共享限流
- Access token 建议更短（15~30 分钟），Refresh token 7~30 天
- 使用 Prometheus + Grafana 拉取 `/metrics` 并配置告警
