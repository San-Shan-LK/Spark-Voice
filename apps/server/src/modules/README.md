# Server Modules Guide

这个目录按 NestJS 模块划分，每个子目录负责一个业务域。

## 快速导航

- `auth/`: 登录凭证、token 刷新、JWT 解析
- `session/`: 会话生命周期、会话列表、总结持久化
- `realtime/`: WebSocket 网关，实时事件收发
- `ai/`: ASR/LLM/TTS provider 与音频流水线装配
- `health/`: 健康检查与启动元信息
- `observability/`: `/metrics` 与 HTTP 指标拦截器
- `openapi/`: `/openapi.json` 导出
- `common/`: 通用工具（日志、指标、限流实现）

## 推荐阅读顺序

1. `../main.ts`
2. `../app.module.ts`
3. `realtime/realtime.gateway.ts`
4. `session/sessions.service.ts`
5. `ai/ai.module.ts`
