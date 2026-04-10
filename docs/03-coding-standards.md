# 03 - 编码规范（命名、函数、变量）

## 1. 命名规范

- 文件名：`kebab-case`（如 `audio-session.service.ts`）
- 变量/函数：`camelCase`（如 `createSession()`）
- 类型/类/接口：`PascalCase`（如 `SessionSummaryDto`）
- 常量：`UPPER_SNAKE_CASE`（如 `MAX_AUDIO_CHUNK_MS`）
- 布尔变量：`is/has/can/should` 前缀（如 `isConnected`）

---

## 2. 函数设计规范

- 单个函数只做一件事
- 函数参数不超过 3 个，超出用对象参数
- 函数返回值必须有明确类型
- 避免隐式副作用（写日志/写库要显式）
- 异步函数统一 `async/await`，处理错误边界

---

## 3. TypeScript 严格规范

- 开启 `strict: true`
- 禁止随意 `any`，优先 `unknown + 类型守卫`
- DTO 入参必须定义并校验
- 公共接口变更需同步更新 `packages/shared`

---

## 4. 目录与模块规范

- `features` 存业务，`components` 存可复用 UI
- 后端 `modules` 按领域划分，不按技术层堆叠
- 公共能力优先下沉 `packages/shared`

---

## 5. 日志与错误规范

- 错误对象至少包含：`code`、`message`、`requestId`
- 关键链路日志必须带：`sessionId`、`latencyMs`
- 对外错误信息要友好，对内日志保留技术细节

---

## 6. 提交与评审规范

- 提交信息：`feat:`、`fix:`、`refactor:`、`docs:`
- PR 模板至少包含：背景、改动点、测试结果、风险
- 合并前必须通过：类型检查 + 单测 + 基础集成测试
