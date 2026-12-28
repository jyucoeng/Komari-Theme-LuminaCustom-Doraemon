import type { PingOverviewBucket } from "@/types/komari";
import { formatNumber } from "@/utils/format";

export function formatPingBucketWindow(bucket: PingOverviewBucket | null) {
  if (!bucket || bucket.startAt == null || bucket.endAt == null) {
    return null;
  }

  const start = new Date(bucket.startAt);
  const end = new Date(bucket.endAt);
  const startText = `${start.getHours().toString().padStart(2, "0")}:${start
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
  const endText = `${end.getHours().toString().padStart(2, "0")}:${end
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
  return `${startText} - ${endText}`;
}

export function formatLatencyBucketSummary(bucket: PingOverviewBucket | null) {
  if (!bucket) return "—";
  if (bucket.value != null) return `${formatNumber(bucket.value)} ms`;
  return bucket.total > 0 ? "失败" : "无样本";
}

export function formatLossBucketSummary(
  bucket: PingOverviewBucket | null,
  separator = " ",
) {
  if (!bucket) return "—";
  if (bucket.total <= 0 || bucket.loss == null) return "无样本";
  return `${formatNumber(bucket.loss)}%${separator}${bucket.lost}/${bucket.total}`;
}

export function formatHealthBucketTooltip(
  bucket: PingOverviewBucket,
  kind: "latency" | "loss",
) {
  const window = formatPingBucketWindow(bucket);
  const summary =
    kind === "latency"
      ? formatLatencyBucketSummary(bucket)
      : formatLossBucketSummary(bucket, " · ");
  return window ? `${window} · ${summary}` : summary;
}

/** 将实时通道下发的近 1 小时延迟统计（均值/最低/最高）格式化为悬停提示。
 *  后端未下发任何一项时返回 null（不挂 title）。 */
export function formatPingHourStatsTitle(stats: {
  avg?: number | null;
  min?: number | null;
  peak?: number | null;
}) {
  const parts: string[] = [];
  if (stats.avg != null && Number.isFinite(stats.avg)) parts.push(`均值 ${formatNumber(stats.avg)} ms`);
  if (stats.min != null && Number.isFinite(stats.min)) parts.push(`最低 ${formatNumber(stats.min)} ms`);
  if (stats.peak != null && Number.isFinite(stats.peak)) parts.push(`最高 ${formatNumber(stats.peak)} ms`);
  if (parts.length === 0) return null;
  return `近 1 小时：${parts.join(" · ")}`;
}

/** Doraemon 定制（参考站 tooltip）：第一行时间 HH:MM:SS，取桶起始时刻
 *  （无起始用结束时刻，都没有返回 null 只显示数值行）。 */
export function formatPingBucketClock(bucket: PingOverviewBucket | null) {
  const at = bucket?.startAt ?? bucket?.endAt;
  if (at == null || !Number.isFinite(at)) return null;
  const d = new Date(at);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Doraemon 定制：第二行只放数值——延迟/丢包整数去小数点、非整数 2 位
 *  「117 ms」「5.60 %」（数字与单位留小间距）；无标签、无样本数。无数据保留「失败/无样本」。 */
export function formatPingBucketValue(
  bucket: PingOverviewBucket,
  kind: "latency" | "loss",
) {
  if (kind === "latency") {
    if (bucket.value != null && Number.isFinite(bucket.value)) {
      return `${formatNumber(bucket.value)} ms`;
    }
    return bucket.total > 0 ? "失败" : "无样本";
  }
  if (bucket.total > 0 && bucket.loss != null && Number.isFinite(bucket.loss)) {
    return `${formatNumber(bucket.loss)} %`;
  }
  return "无样本";
}
