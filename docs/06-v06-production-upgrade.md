# v0.6 生产化增强说明

## 本版本目标

在 v0.5 的基础上补齐三项上线前关键能力：

- JWT 鉴权（HTTP + WebSocket）
- 统一限流（避免刷接口与成本失控）
- 结构化日志（便于监控与排障）

## 1) 鉴权设计

- 新增 demo token 接口：`GET /api/auth/demo-token?userId=demo-user`
- HTTP 查询历史：`/api/sessions` 必须带 `Authorization: Bearer <token>`
- WebSocket 连接：`ws://localhost:3001/ws?token=<token>`
- 服务端会做 token 校验，失败直接返回 `UNAUTHORIZED`

## 2) 限流设计

- 采用内存限流器（窗口 60s，默认 120 次）
- 限流键：
  - HTTP：`http:sessions:<userId>`
  - WS：`ws:<userId>`
- 超限后返回：
  - HTTP: `429 RATE_LIMITED`
  - WS: `server.error` + `RATE_LIMITED`

## 3) 结构化日志

- 日志统一 JSON 输出
- 字段包含：`level`、`message`、`ts` 以及上下文（`traceId`、`userId`、`sessionId`）
- 关键事件：
  - `server_started`
  - `ws_connected/ws_closed`
  - `audio_chunk_processed`
  - `session_started/session_stopped`
  - `bootstrap_failed`

## 4) 文件清单

- 鉴权：`apps/server/src/modules/auth/jwt-auth.ts`
- 限流：`apps/server/src/modules/common/rate-limiter.ts`
- 日志：`apps/server/src/modules/common/logger.ts`
- 服务入口接线：`apps/server/src/main.ts`
- 前端接 token：`apps/web/src/app/page.tsx`
- Docker 联调：`infra/compose/docker-compose.v06.yml`

## 5) 生产环境建议

- 将 JWT secret 放到 Secret Manager，不要写死在 `.env`
- 限流器升级为 Redis 版本，支持多实例横向扩容
- 接入真实身份系统（OIDC/企业 SSO）
- 日志接入 ELK/Loki，并配置错误告警规则
