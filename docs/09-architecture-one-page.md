# SparkVoice 架构一页图

这份文档用于快速理解项目的 **模块关系** 和 **请求流向**（NestJS + Next.js）。

## 1) 后端模块依赖图（NestJS）

```mermaid
flowchart TD
  APP[AppModule]

  APP --> INFRA[InfraModule]
  APP --> AUTH[modules/auth/AuthModule]
  APP --> AI[modules/ai/AiModule]
  APP --> SESSION[modules/session/SessionModule]
  APP --> REALTIME[modules/realtime/RealtimeModule]
  APP --> HEALTH[modules/health/HealthModule]
  APP --> OBS[modules/observability/ObservabilityModule]
  APP --> OAPI[modules/openapi/OpenApiModule]

  SESSION --> AUTH
  SESSION --> AI
  REALTIME --> SESSION
  REALTIME --> AUTH

  INFRA --> DB[(PostgreSQL)]
  INFRA --> REDIS[(Redis)]
```

## 2) 关键服务关系图

```mermaid
flowchart LR
  GW[RealtimeGateway]
  SS[SessionsService]
  AP[AudioPipelineService]
  JWT[JwtAuthService]
  RL[RateLimiterService]
  REPO[SessionRepository]
  CACHE[SessionCacheService]
  OPENAI[OpenAI ASR/LLM/TTS]

  GW --> JWT
  GW --> RL
  GW --> SS

  SS --> AP
  SS --> REPO
  SS --> CACHE
  AP --> OPENAI
```

## 3) 前后端交互总览

```mermaid
sequenceDiagram
  participant Web as Next.js Web
  participant API as Nest HTTP
  participant WS as Nest RealtimeGateway
  participant Svc as SessionsService
  participant AI as AudioPipeline(OpenAI)
  participant DB as PostgreSQL/Redis

  Web->>API: GET /api/auth/demo-token
  API-->>Web: accessToken + refreshToken

  Web->>WS: connect /ws?token=accessToken
  Web->>WS: client.start_session
  WS->>Svc: onStartSession()
  Svc->>DB: create session + cache meta

  loop streaming
    Web->>WS: client.audio_chunk
    WS->>Svc: processAudio()
    Svc->>AI: ASR -> LLM -> TTS
    Svc->>DB: final chunks persist + cache invalidation
    WS-->>Web: asr_partial / llm_delta / tts_chunk
  end

  Web->>WS: client.stop_session
  WS->>Svc: stopSession()
  Svc->>DB: save summary + finish session
  WS-->>Web: server.session_summary

  Web->>API: GET /api/sessions (Bearer)
  API->>Svc: listSessions()
  Svc->>DB: Redis hit/miss + Postgres fallback
  API-->>Web: sessions list
```

## 4) 你最该从哪里看代码

- 后端启动：`apps/server/src/main.ts`
- 模块入口：`apps/server/src/app.module.ts`
- 会话主逻辑：`apps/server/src/modules/session/sessions.service.ts`
- 实时网关：`apps/server/src/modules/realtime/realtime.gateway.ts`
- 前端入口：`apps/web/src/app/page.tsx`
