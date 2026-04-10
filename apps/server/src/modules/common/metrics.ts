/**
 * Prometheus 风格指标：支持 label，便于 Grafana 按路由 / 事件维度拆分。
 * 内存计数器，多实例部署时需配合远端聚合或改用 pushgateway。
 */

function escapeLabelValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function seriesKey(metric: string, labels: Record<string, string>): string {
  const pairs = Object.keys(labels)
    .sort()
    .map((k) => `${k}::${labels[k]}`);
  return `${metric}@@${pairs.join("||")}`;
}

const counters = new Map<string, { metric: string; labels: Record<string, string>; value: number }>();

export function incLabeled(metric: string, labels: Record<string, string>, by = 1): void {
  const key = seriesKey(metric, labels);
  const existing = counters.get(key);
  if (existing) {
    existing.value += by;
    return;
  }
  counters.set(key, { metric, labels: { ...labels }, value: by });
}

/** 无 label 的计数（兼容旧调用习惯） */
export function incCounter(name: string, by = 1): void {
  incLabeled(name, {}, by);
}

function formatSeries(metric: string, labels: Record<string, string>, value: number): string {
  const keys = Object.keys(labels).sort();
  if (keys.length === 0) {
    return `${metric} ${value}`;
  }
  const inner = keys.map((k) => `${k}="${escapeLabelValue(labels[k])}"`).join(",");
  return `${metric}{${inner}} ${value}`;
}

const HELP: Record<string, string> = {
  sparkvoice_http_requests_total: "Total HTTP requests.",
  sparkvoice_ws_messages_total: "Total WebSocket messages received.",
  sparkvoice_ws_errors_total: "Total WebSocket processing errors.",
  sparkvoice_auth_failures_total: "Total authentication failures.",
  sparkvoice_rate_limited_total: "Total rate limited requests.",
  sparkvoice_session_cache_hits_total: "Session list cache hits.",
  sparkvoice_session_cache_misses_total: "Session list cache misses."
};

export function renderPrometheusMetrics(): string {
  const byMetric = new Map<string, Array<{ labels: Record<string, string>; value: number }>>();
  for (const entry of counters.values()) {
    const list = byMetric.get(entry.metric) ?? [];
    list.push({ labels: entry.labels, value: entry.value });
    byMetric.set(entry.metric, list);
  }

  const lines: string[] = [];
  const metricNames = Array.from(byMetric.keys()).sort();
  for (const metric of metricNames) {
    const help = HELP[metric];
    if (help) {
      lines.push(`# HELP ${metric} ${help}`);
      lines.push(`# TYPE ${metric} counter`);
    }
    const series = byMetric.get(metric) ?? [];
    for (const s of series.sort((a, b) => seriesKey(metric, a.labels).localeCompare(seriesKey(metric, b.labels)))) {
      lines.push(formatSeries(metric, s.labels, s.value));
    }
  }
  return lines.join("\n");
}
