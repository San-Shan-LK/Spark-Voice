export type LogLevel = "info" | "warn" | "error";

export function log(level: LogLevel, message: string, data: Record<string, unknown> = {}): void {
  // 统一输出 JSON 日志，便于后续接入 ELK/Loki 等日志平台。
  const payload = {
    level,
    message,
    ts: new Date().toISOString(),
    ...data
  };
  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
    return;
  }
  console.log(serialized);
}
