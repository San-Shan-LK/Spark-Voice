# ai 模块

## 作用

- 装配 ASR/LLM/TTS provider
- 统一音频处理与总结生成流程

## 关键文件

- `ai.module.ts`：provider 装配入口
- `openai-*.provider.ts`：OpenAI 各能力实现
- `audio-pipeline.service.ts`（位于 `realtime/`）：调用链核心

## 常改点

- 模型切换（Whisper / GPT / TTS voice）
- 失败降级策略
- Prompt 与总结解析规则
