# 04 - 打包、部署与运维

## 1. 环境分层

- `local`：本地开发联调
- `staging`：预发布验证
- `production`：线上环境

每个环境独立配置：

- 模型供应商与 Key
- 数据库连接
- Redis 地址
- 日志等级与采样率

---

## 2. Docker 化建议

容器划分：

- `web`：Next.js
- `server`：NestJS
- `postgres`
- `redis`
- （可选）`nginx` 反向代理

原则：

- 一服务一容器
- 配置通过环境变量注入
- 镜像多阶段构建，减小体积

---

## 3. CI/CD 建议

流水线阶段：

1. Install
2. Lint
3. Type Check
4. Test
5. Build
6. Docker Build/Push
7. Deploy

部署策略：

- 先 staging 冒烟测试
- 再 production 滚动发布
- 保留一键回滚版本

---

## 4. 监控与日志（上线必备）

指标：

- API P95/P99 延迟
- WebSocket 连接数与断连率
- ASR 成功率、TTS 成功率
- LLM 首 token 延迟与失败率

日志：

- 结构化 JSON 日志
- 统一 `traceId/sessionId/userId`
- 错误分级告警（S1/S2/S3）

---

## 5. 容量与成本治理

- 请求限流：按用户/IP/会话限流
- Token 控制：上下文裁剪 + 总结压缩
- 模型路由：小模型优先，大模型兜底
- 缓存策略：常见问答可短期缓存

---

## 6. 安全策略

- Secret 使用 Secret Manager（不要写死在镜像）
- 最小权限原则（数据库、对象存储、日志系统）
- 输入输出审计（内容安全与合规）
- 关键操作保留审计日志
