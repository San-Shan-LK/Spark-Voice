#!/usr/bin/env node
/**
 * 轻量 HTTP 压测（无需 k6）。并发请求 /health 与可选 /api/sessions。
 * 用法：
 *   node scripts/load-test.mjs
 *   BASE_URL=http://localhost:3001 CONCURRENCY=20 DURATION_MS=5000 node scripts/load-test.mjs
 */

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 10);
const DURATION_MS = Number(process.env.DURATION_MS ?? 3000);
const SESSIONS_TEST = process.env.SESSIONS_TEST === "1";

async function oneHealth() {
  const t0 = performance.now();
  const r = await fetch(`${BASE_URL}/health`);
  const ms = performance.now() - t0;
  return { ok: r.ok, status: r.status, ms };
}

async function oneSessions(accessToken) {
  const t0 = performance.now();
  const r = await fetch(`${BASE_URL}/api/sessions?limit=10`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const ms = performance.now() - t0;
  return { ok: r.ok, status: r.status, ms };
}

async function main() {
  let accessToken = "";
  if (SESSIONS_TEST) {
    const tr = await fetch(`${BASE_URL}/api/auth/demo-token?userId=load-test-user`);
    const body = await tr.json();
    accessToken = body.accessToken;
    if (!accessToken) {
      console.error("无法获取 accessToken，退出");
      process.exit(1);
    }
  }

  const results = { ok: 0, fail: 0, latencies: [] };
  let stop = false;
  const timer = setTimeout(() => {
    stop = true;
  }, DURATION_MS);

  const worker = async () => {
    while (!stop) {
      try {
        const res = SESSIONS_TEST
          ? await oneSessions(accessToken)
          : await oneHealth();
        results.latencies.push(res.ms);
        if (res.ok) results.ok += 1;
        else results.fail += 1;
      } catch {
        results.fail += 1;
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  clearTimeout(timer);

  results.latencies.sort((a, b) => a - b);
  const p95 = results.latencies[Math.floor(results.latencies.length * 0.95)] ?? 0;
  const avg =
    results.latencies.reduce((a, b) => a + b, 0) / (results.latencies.length || 1);

  console.log(
    JSON.stringify(
      {
        baseUrl: BASE_URL,
        concurrency: CONCURRENCY,
        durationMs: DURATION_MS,
        sessionsTest: SESSIONS_TEST,
        ok: results.ok,
        fail: results.fail,
        avgMs: Number(avg.toFixed(2)),
        p95Ms: Number(p95.toFixed(2))
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
