# SparkVoice - AI 实时语音对话项目

SparkVoice 是一个面向实战的 AI 语音对话系统，目标能力：

- 实时语音采集、降噪与播放
- ASR（语音识别）+ LLM（对话）+ TTS（语音合成）端到端链路
- 低延迟 WebSocket 流式交互
- 会话摘要与关键要点提取
- 可观测、可部署、可扩展的工程化架构

## 1. 技术栈（与你的规划对齐）

- 前端：`Next.js 15` + `React 18` + `TypeScript`
- 后端：`NestJS` + `WebSocket` + `Socket.io`
- AI 服务：`OpenAI Whisper`、`OpenAI TTS / Azure TTS`、`GPT-4o / DeepSeek`
- 数据层：`PostgreSQL` + `Redis`
- 工程化：`Monorepo`、`Docker`、日志与监控

## 2. 项目结构

```txt
sparkvoice/
├─ apps/
│  ├─ web/                  # Next.js 前端
│  └─ server/               # NestJS 后端
├─ packages/
│  ├─ shared/               # 共享类型、常量、工具
│  └─ config/               # 共享 tsconfig/eslint/prettier
├─ infra/
│  ├─ docker/               # Dockerfile 与容器配置
│  └─ compose/              # 本地联调 compose
├─ docs/
│  ├─ 01-tech-crash-course.md
│  ├─ 02-architecture.md
│  ├─ 03-coding-standards.md
│  └─ 04-deploy-and-ops.md
├─ package.json
├─ tsconfig.base.json
└─ .env.example
```

## 3. 快速开始（建议）

1. 先阅读文档：`docs/01-tech-crash-course.md`
2. 按路线学习与分工：`docs/02-architecture.md`
3. 严格遵循规范：`docs/03-coding-standards.md`
4. 本地容器化联调：`docs/04-deploy-and-ops.md`
5. 新增学习目录：`docs/learning/00-学习总览与执行顺序.md`
6. v0.5 架构与流程：`docs/05-v05-architecture-and-flow.md`
7. v0.6 生产化增强：`docs/06-v06-production-upgrade.md`
8. v0.7 扩展与可观测：`docs/07-v07-scale-and-observability.md`
9. v0.8 缓存与 OpenAPI：`docs/08-v08-cache-openapi-loadtest.md`
10. 一页架构图：`docs/09-architecture-one-page.md`

## 3.1 本地启动（MVP）

```bash
npm install
npm run dev
```

- Web 端默认：`http://localhost:3000`
- Server WS：`ws://localhost:3001/ws`
- 首次进入先在 `/login` 注册或登录，随后进入 `/app` 工作台进行语音会话。

## 3.2 开启 v0.4（真实 OpenAI ASR + LLM + TTS）

1. 复制 `.env.example` 为 `.env`
2. 配置 `OPENAI_API_KEY`
3. 启动后端时会输出：
   - `ai-mode=openai-enabled (asr+llm+tts)`：已启用真实模型
   - `ai-mode=mock-fallback`：未配置 key，自动使用 mock 兜底

页面支持 `Interrupt Playback`，可打断当前 TTS 播放。

### 实时回复策略（单一版）

- 当前固定为：每 4 个音频分片触发一次完整 AI（ASR + LLM + TTS），约等于每 2 秒语音触发一次回复。
- 你可以把它理解为“说完一小段就回复”，无需再调参数。

## 3.3 会话持久化 + 历史查询 API

1. 启动本地依赖：
   - `docker compose -f infra/compose/docker-compose.local.yml up -d`
2. 复制 `.env.example` 为 `.env`
3. 确保配置：
   - `OPENAI_API_KEY=...`
   - `POSTGRES_URL=postgresql://postgres:postgres@localhost:5432/sparkvoice`
4. 启动：
   - `npm run dev`
5. 历史会话查询：
   - 先注册/登录获取 token：`POST /api/auth/register` 或 `POST /api/auth/login`
   - 再带 `Authorization: Bearer <token>` 请求 `http://localhost:3001/api/sessions?limit=20`

## 3.4 鉴权与安全（JWT + 限流 + 结构化日志）

1. 配置 `.env`：
   - `JWT_SECRET=...`
   - `RATE_LIMIT_PER_MINUTE=120`
2. 运行：`npm run dev`
3. 验证：
   - 调用 `POST /api/auth/register` 或 `POST /api/auth/login` 获取 token
   - 调用 `GET /api/auth/me` 验证身份
   - 使用 token 建立 WS 连接并访问 `/api/sessions`
   - 观察后端日志为 JSON 格式（含 `message`、`ts` 等字段）
4. 可选 Docker 一键联调：
   - `docker compose -f infra/compose/docker-compose.v06.yml up --build`

### 3.4.1 注册/登录安全层（新增）

- 人机验证：支持 Cloudflare Turnstile（配置 `TURNSTILE_SECRET_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY`）
- 邮箱验证码：注册前先调用 `POST /api/auth/send-register-code`，再携带验证码调用 `POST /api/auth/register`
- 登录防爆破：同邮箱+IP 连续失败会触发临时锁定
- 认证限流：注册/登录/发送验证码接口增加独立限流
- 密码策略：至少 8 位，包含字母和数字
- 生产环境启动保护：必须配置强 `JWT_SECRET`、`TURNSTILE_SECRET_KEY`，且 `CAPTCHA_BYPASS=false`
- 生产环境禁用：`GET /api/auth/demo-token`

### 3.4.2 安全配置建议（生产）

- `NODE_ENV=production`
- `JWT_SECRET` 使用 24 位以上高强度随机值
- `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` 必填
- `CAPTCHA_BYPASS=false`（仅允许开发环境临时设为 `true`）

### 3.4.3 验证码邮件通道（生产必配）

- 至少配置一种邮件通道：
  - Resend：`RESEND_API_KEY`
  - SMTP：`SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS`
- 发件人地址：`AUTH_FROM_EMAIL`
- 说明：生产环境若未配置邮件通道，服务会拒绝启动。

## 3.5 开启 v0.7（Redis 限流 + Refresh Token + Metrics）

1. `.env` 确保配置：
   - `REDIS_URL=redis://localhost:6379`
2. 获取 token：
   - `POST /api/auth/login`
3. 刷新 token：
   - `POST /api/auth/refresh` with `{ "refreshToken": "..." }`
4. 查看 metrics：
   - `GET /metrics`

## 3.6 v0.8（会话 Redis 缓存 + 标签指标 + OpenAPI + 压测）

- OpenAPI：`http://localhost:3001/openapi.json`
- 压测：`npm run load-test`（可选 `SESSIONS_TEST=1` 压测鉴权接口，见 `docs/08-v08-cache-openapi-loadtest.md`）

## 3.7 NestJS 模块结构（v0.9）

- `apps/server/src/app.module.ts`：只负责聚合子模块
- `apps/server/src/infra/`：`InfraModule`（全局）— Redis 限流、`SessionCacheService`、`SessionRepository` 可选注入
- `apps/server/src/modules/auth/`：`AuthModule` — `JwtAuthService` + `AuthService` + `AuthController`
- `apps/server/src/modules/ai/`：`AiModule` — `AudioPipelineService` 工厂
- `apps/server/src/modules/session/`：`SessionModule` — `SessionsService`（会话领域逻辑）+ `SessionsController`
- `apps/server/src/modules/realtime/`：`RealtimeModule` — `RealtimeGateway`（Socket.io）
- `apps/server/src/modules/health/`：`HealthModule` — `HealthService` + `ServerMetaService`
- `apps/server/src/modules/observability/`：`ObservabilityModule` — `/metrics`
- `apps/server/src/modules/openapi/`：`OpenApiModule` — `/openapi.json`
- WebSocket 使用 Socket.io，前端 `path: /ws`

## 4. 里程碑建议

- 第 1-2 周：TypeScript/React/Git + 初始化工程
- 第 3-4 周：前后端按职责并行开发
- 第 5-8 周：语音链路 + LLM + 摘要完整跑通
- 第 9-10 周：容器化、上线、监控与稳定性提升

---

如需我继续，我可以下一步直接补齐：

- `apps/web` 的基础页面与语音采集 Hook
- `apps/server` 的 WebSocket Gateway 与 AI Adapter 接口
- 一键本地启动（PostgreSQL + Redis + server + web）的 `docker compose`
