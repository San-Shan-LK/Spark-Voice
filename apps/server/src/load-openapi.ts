import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** 运行时加载 OpenAPI JSON（开发与 dist 均指向 apps/server/openapi/） */
export function loadOpenApiSpec(): Record<string, unknown> {
  const dir = dirname(fileURLToPath(import.meta.url));
  const path = join(dir, "..", "openapi", "sparkvoice.openapi.json");
  const raw = readFileSync(path, "utf-8");
  return JSON.parse(raw) as Record<string, unknown>;
}
