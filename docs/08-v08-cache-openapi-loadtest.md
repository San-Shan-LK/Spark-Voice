# v0.8 会话缓存、标签指标、OpenAPI、压测

## 1. Redis 会话热缓存

- 实现：`apps/server/src/modules/session/session-cache.ts`
- 行为简述：
  - 会话开始：写入 `sv:session:{id}:meta`，带 TTL
  - **final** 轮次落库后：追加 `sv:session:{id}:tail`（最近若干条 user/assistant 摘要），并 **失效** 用户会话列表短缓存
  - `GET /api/sessions`：优先读 Redis 短缓存（约 30s），miss 时查 PostgreSQL 并回写缓存
  - 会话结束：删除 meta/tail，并再次失效用户列表缓存

响应中 `cached: true/false` 表示列表是否来自缓存。

## 2. Prometheus 标签指标

- 实现：`apps/server/src/modules/common/metrics.ts`
- `sparkvoice_http_requests_total{method,route,status}`
- `sparkvoice_ws_messages_total{event}`
- `sparkvoice_auth_failures_total{channel,reason}`
- `sparkvoice_rate_limited_total{channel,route?}`
- `sparkvoice_session_cache_hits_total` / `sparkvoice_session_cache_misses_total`
- 其余见 `/metrics` 实际输出

## 3. OpenAPI

- 规范文件：`apps/server/openapi/sparkvoice.openapi.json`
- 运行时：`GET /openapi.json`
- 可导入 Swagger UI / Stoplight / Apifox

## 4. 压测脚本

- 脚本：`scripts/load-test.mjs`
- 根目录：`npm run load-test`
- 仅打 `/health`（默认）或带鉴权打 `/api/sessions`：

```bash
SESSIONS_TEST=1 CONCURRENCY=30 DURATION_MS=5000 npm run load-test
```

Windows PowerShell：

```powershell
$env:SESSIONS_TEST="1"; $env:CONCURRENCY="20"; npm run load-test
```

## 5. 生产注意

- Redis `KEYS` 仅用于开发规模；上线应改为 `SCAN` 或维护固定 key 列表
- 列表缓存 TTL 与 `invalidate` 策略需与产品一致（强一致读可走 `?nocache=1` 后续可加）
