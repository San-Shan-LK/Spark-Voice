# 01 - 技术速通（基础 + 前沿）

本文目标：在最短时间建立“能开发、能排错、能扩展”的技术认知。

## A. TypeScript 语法与类型系统（第 1-2 周核心）

你们必须掌握：

- 基础类型：`string | number | boolean | null | undefined`
- 结构类型：`interface`、`type`、`extends`、`implements`
- 联合/交叉：`A | B`、`A & B`
- 泛型：`<T>`、泛型约束 `T extends`
- 工具类型：`Partial`、`Pick`、`Omit`、`Record`、`ReturnType`
- 严格模式：`strict: true`，避免 `any`
- 判别联合：通过 `kind` 字段做分支收窄

工程建议：

- 所有 API 入参/出参都写类型
- 不要在业务代码使用裸 `any`
- 共享类型放在 `packages/shared`

---

## B. React 函数组件与 Hooks

核心点：

- 组件状态：`useState`
- 生命周期副作用：`useEffect`
- 引用与媒体对象：`useRef`
- 性能优化：`useMemo`、`useCallback`
- 自定义 Hook：封装语音采集、WebSocket 连接、会话状态

语音场景重点：

- `MediaRecorder` 负责采集
- `AudioContext` 做音频处理（VAD、增益、降噪前处理）
- 组件只负责展示，逻辑放 Hook

---

## C. Git 版本控制（团队协作必须）

建议流程：

- 分支模型：`main`（稳定）+ `dev`（集成）+ `feature/*`
- 提交规范：`feat/fix/refactor/docs/chore`
- 每个 PR 只做一件事，确保可 review
- 引入 `pre-commit`：格式检查、类型检查、单测

---

## D. NestJS + WebSocket + OpenAI API

NestJS 价值：

- 模块化（`Module`）、依赖注入（`Provider`）、清晰边界
- 适合复杂业务的可维护结构

WebSocket 关键：

- 长连接、低延迟
- 双向流式：前端持续发音频分片，后端持续推识别/回复/TTS 分片

OpenAI 接入建议：

- 封装 `AiProvider` 接口，底层可切换 GPT/DeepSeek
- 所有外部 API 必须有超时、重试、熔断与降级

---

## E. Next.js 15 + 状态管理 + Web Audio API

Next.js 15 重点：

- App Router + Server/Client 组件分层
- 路由组织清晰，页面与业务解耦

状态管理建议：

- 简单场景：`useState + Context`
- 中等复杂：`Zustand`
- 会话态按域拆分：`sessionStore`、`audioStore`、`uiStore`

Web Audio API 重点：

- 音频采集、实时播放、回声处理
- 为未来 AEC/NS/VAD 能力预留扩展点

---

## F. ASR / TTS / LLM 能力速通

### 1) ASR（OpenAI Whisper）

- 输入：音频流或切片
- 输出：文本 + 时间戳（可选）
- 工程建议：短切片（如 200ms~1000ms）+ 分段拼接

### 2) TTS（OpenAI / Azure）

- 输入：文本
- 输出：音频流
- 关注指标：首包时延、自然度、情感一致性

### 3) LLM（GPT-4o / DeepSeek）

- 输入：历史对话 + 当前用户语句 + 系统提示词
- 输出：流式文本（可边生成边 TTS）
- 核心工程：上下文裁剪、提示词版本管理、内容安全

---

## G. PostgreSQL + Redis

- PostgreSQL：会话、消息、摘要、用户配置等持久化
- Redis：会话热数据、限流计数、短期缓存、消息队列

典型分工：

- 强一致/可追溯：PostgreSQL
- 高频读写/低时延：Redis

---

## H. 最前沿 AI 开发重点（2026 实战方向）

- 多模态实时模型：语音输入 + 文本/音频输出的一体化编排
- Agent 化工作流：工具调用、函数调用、任务路由
- RAG 增强：会话与知识库融合，减少幻觉
- 结构化输出：JSON Schema 约束，提升系统稳定性
- 安全治理：提示注入防护、输出审核、PII 脱敏
- 成本治理：模型分层路由（小模型优先，大模型兜底）

---

## I. 学习到开发的落地顺序

1. 先搭可运行骨架（前后端 + WebSocket）
2. 跑通“语音 -> 文本 -> LLM -> 文本 -> 语音”最小闭环
3. 再做优化（延迟、稳定性、音质）
4. 最后做总结、监控、部署、压测
