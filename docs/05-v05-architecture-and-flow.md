# SparkVoice v0.5 架构图与使用流程

## 1) 整体架构图

```mermaid
flowchart LR
  U[Browser User] --> W[Next.js Web App]
  W -->|WebSocket audio chunk| G[Server WS Gateway]
  G --> P[AudioPipelineService]
  P --> A[ASR Provider<br/>OpenAI Whisper]
  P --> L[LLM Provider<br/>GPT-4o / DeepSeek]
  P --> T[TTS Provider<br/>OpenAI TTS]
  P --> R[(SessionRepository)]
  R --> PG[(PostgreSQL)]
  W <-->|asr/llm/tts events| G
  W -->|GET /api/sessions| API[Server HTTP API]
  API --> R
```

## 2) 实时会话时序图

```mermaid
sequenceDiagram
  participant C as Client(Web)
  participant S as Server(WS)
  participant P as AudioPipeline
  participant O as OpenAI
  participant DB as PostgreSQL

  C->>S: client.start_session
  S->>DB: createSession
  S-->>C: server.asr_partial(会话已建立)

  loop 每个音频分片
    C->>S: client.audio_chunk
    S->>P: processAudioChunk
    alt final 分片
      P->>O: ASR + LLM + TTS
      P-->>S: asrText/llmDelta/ttsChunk
      S->>DB: save user + assistant message
    else 非 final 分片
      P-->>S: 轻量 mock 回显
    end
    S-->>C: server.asr_partial / server.llm_delta / server.tts_chunk
  end

  C->>S: client.stop_session
  S->>P: generateSessionSummary
  S->>DB: save summary + finish session
  S-->>C: server.session_summary
```

## 3) 使用流程（开发/联调）

1. 启动依赖：PostgreSQL、Redis（可用 `infra/compose/docker-compose.local.yml`）
2. 配置 `.env`（至少 `OPENAI_API_KEY`、`POSTGRES_URL`）
3. 根目录运行 `npm install` 和 `npm run dev`
4. 打开 `http://localhost:3000`
5. 页面依次点击：
   - Connect + Start Session
   - Start Mic Streaming
   - Stop Mic Streaming
   - Stop Session
6. 查询历史会话：
   - `GET http://localhost:3001/api/sessions?userId=demo-user&limit=20`

## 4) v0.5 提供的生产级基础能力

- Provider 抽象层（ASR/LLM/TTS 可替换）
- 失败降级（OpenAI 异常自动 mock fallback）
- 数据持久化（sessions/messages/summaries）
- 健康检查与查询 API（`/health`、`/api/sessions`）
- 关键链路注释与模块边界清晰，便于团队协作扩展

## 5) 后续建议（上线前）

- 引入数据库迁移工具（Prisma/Flyway）
- 增加鉴权（JWT）和用户隔离
- 增加限流与审计日志（PII 脱敏）
- 加入队列异步化（总结与长文本 TTS）
