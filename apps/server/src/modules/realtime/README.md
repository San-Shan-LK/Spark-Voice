# realtime 模块

## 作用

- 承载 WebSocket（Socket.io）实时通信
- 在连接阶段做鉴权
- 对每条消息做限流与路由

## 关键文件

- `realtime.module.ts`
- `realtime.gateway.ts`
- `audio-pipeline.service.ts`

## 常改点

- 事件协议与 payload 结构
- 连接鉴权策略（query token / header）
- 实时推送粒度（ASR/LLM/TTS 是否拆分）
