# auth 模块

## 作用

- 提供 JWT 的签发与校验（`accessToken` / `refreshToken`）
- 暴露认证相关 HTTP 接口

## 关键文件

- `auth.module.ts`：注册模块
- `auth.controller.ts`：`/api/auth/demo-token`、`/api/auth/refresh`
- `jwt-auth.ts`：JWT 核心逻辑

## 常改点

- token 过期时间
- 签名算法与 secret 管理
- demo token 逻辑替换为真实登录体系
