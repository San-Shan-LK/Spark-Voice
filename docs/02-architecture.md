# 02 - 项目架构设计（可维护、可扩展）

## 1. 目标架构图（逻辑）

```txt
[Web Client]
  └─ 音频采集/Web Audio
      └─ WebSocket
          └─ [NestJS Gateway]
              ├─ Audio Pipeline Service
              │   ├─ ASR Adapter (Whisper)
              │   ├─ LLM Adapter (GPT/DeepSeek)
              │   └─ TTS Adapter (OpenAI/Azure)
              ├─ Session Service (Redis)
              ├─ Summary Service (LLM + Postgres)
              └─ Observability (log/trace/metrics)
```

---

## 2. Monorepo 模块边界

### `apps/web`（Next.js）

- `app/`：页面与路由
- `features/audio/`：采集、播放、音频状态
- `features/chat/`：消息流展示与交互
- `services/ws/`：WebSocket 客户端封装
- `stores/`：前端状态管理

### `apps/server`（NestJS）

- `modules/realtime/`：WebSocket Gateway
- `modules/ai/`：ASR/LLM/TTS 适配层
- `modules/session/`：会话管理
- `modules/summary/`：总结生成与存储
- `modules/health/`：健康检查

### `packages/shared`

- DTO 类型定义：前后端统一
- 常量与事件名：`WS_EVENTS`
- 工具函数：时间、ID、错误码

---

## 3. 关键数据流（实时对话）

1. 前端开始录音，分片发送 `audio.chunk`
2. 后端接收并送入 ASR，返回中间识别 `asr.partial`
3. ASR 完整句触发 LLM，流式返回 `llm.delta`
4. 文本片段送 TTS，流式返回 `tts.chunk`
5. 前端边收边播，形成实时对话体验
6. 会话结束，调用 Summary 服务生成会话总结

---

## 4. 接口与事件约定（建议）

- `client.start_session`
- `client.audio_chunk`
- `client.stop_session`
- `server.asr_partial`
- `server.llm_delta`
- `server.tts_chunk`
- `server.session_summary`
- `server.error`

事件名统一放在 `packages/shared`，禁止硬编码字符串。

---

## 5. 稳定性与可维护性原则

- 单一职责：一个模块只处理一个领域
- 面向接口：`AiProvider`、`AsrProvider`、`TtsProvider`
- 可替换：模型/云厂商切换不影响上层业务
- 可测试：业务逻辑与第三方 SDK 解耦，方便 mock
- 可观测：每个请求可追踪 `requestId` + `sessionId`

---

## 6. 延迟优化策略（语音项目关键）

- 音频切片粒度优化（过大延迟高，过小开销大）
- LLM 流式输出 + TTS 增量合成
- Redis 缓存系统提示词与会话上下文摘要
- 网络层开启压缩与二进制传输

---

## 7. 安全与合规建议

- API Key 仅存后端，不可暴露前端
- `.env` 管理敏感配置，禁止入库
- 对用户输入与模型输出做审核与过滤
- 对日志做脱敏（手机号、邮箱、身份证等）
