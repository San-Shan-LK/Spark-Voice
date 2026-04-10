# session 模块

## 作用

- 管理会话生命周期（开始、处理中、结束）
- 查询历史会话与缓存命中策略
- 对接 `AudioPipelineService` 并在 final 轮次落库

## 关键文件

- `session.module.ts`：模块注册
- `sessions.controller.ts`：`GET /api/sessions`
- `sessions.service.ts`：核心业务编排
- `session-repository.ts`：PostgreSQL 持久化
- `session-cache.ts`：Redis 热缓存

## 常改点

- 列表缓存 TTL
- final 分片判定策略
- 会话总结格式和落库字段
