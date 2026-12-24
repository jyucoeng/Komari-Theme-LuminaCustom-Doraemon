// 大卡与紧凑卡共享的格式化和命中逻辑。

import { formatUptimeDays } from "@/utils/format";
import { normalizeMetricBarRedThresholdPct } from "@/utils/metricTone";

/** 卡片标签行的完整 tag 列表 tooltip(几种卡片布局共用同一文案)。 */
export function joinTagTitle(tags: { label: string }[]) {
  return tags.map((tag) => tag.label).join(" / ");
}

/** 0..1 之间的填充比例，非数值按 0 处理。 */
export function clamp01(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

// Doraemon 定制：指标进度条达到变红阈值统一红色，不再用各自的配色；
// 未到阈值保持传入的配色。阈值来自主题设置「配色」
// metricBarRedThresholdPct，默认 90（%），缺失/非法回落默认。
export function metricBarPaint(paint: string, fraction: number, thresholdPct?: number) {
  return clamp01(fraction) * 100 >= normalizeMetricBarRedThresholdPct(thresholdPct)
    ? "var(--status-error)"
    : paint;
}

/**
 * Doraemon 定制 v1.0.26：百分比统一小数点后 2 位，不带 % 后缀
 * （列表用，保留 "0.00" 这类定宽写法）。带后缀版本见 formatCompactPercent。
 */
export function compactPercentText(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

/** Doraemon 定制 v1.0.26：百分比统一小数点后 2 位（紧凑卡用）。 */
export function formatCompactPercent(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0.00%";
  return `${value.toFixed(2)}%`;
}

/** 卡片到期文案:"余 X天";无到期时 "余 --"。 */
export function formatCompactExpire({ value, unit }: { value: string; unit: string }) {
  if (value === "—") return "余 --";
  return unit ? `余 ${value}${unit}` : value;
}

/** 非法或非正时长返回空串。 */
export function formatCompactUptime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const uptime = formatUptimeDays(seconds);
  return `在线：${uptime.value}${uptime.unit}`;
}

/** 区分已绑定但无样本与未配置 Ping。 */
export function pingEmptyLabels(hasHomepagePingBinding: boolean): { title: string; text: string } {
  return hasHomepagePingBinding
    ? { title: "暂无有效样本", text: "无样本" }
    : { title: "未配置首页 Ping", text: "未配置" };
}

/** 生成“Debian 12”这类简短系统标签。 */
export function formatOsLabel(osName: string, rawOs?: string | null): string {
  if (!rawOs) return osName;
  const match = rawOs.match(/\d+(?:\.\d+)?/);
  return match ? `${osName} ${match[0]}` : osName;
}

/** 节点卡片头部"查看实例详情"链接的 title 和 aria-label。 */
export function nodeDetailLinkLabels(
  name: string,
  osName: string,
  options?: { offline?: boolean; lastSeen?: string | null },
) {
  const status =
    options?.offline === true
      ? options.lastSeen
        ? `离线，最后在线 ${options.lastSeen}`
        : "离线"
      : "在线";
  return {
    title: `${osName} · 查看详情`,
    ariaLabel: `查看 ${name} 详情，${status}，系统 ${osName}`,
  };
}

/** 极小但非零流量只显示一段内的细提示，避免夸大用量。 */
export const TRAFFIC_SLIVER_RATIO = 0.1;

// LatencyBars(延迟)和 QualityBars(丢包)共享的柱状条几何/命中检测。两者都渲染
// 定数量的 canvas 柱子行,所以 slot 计算和柱宽/间距必须保持一致。

/** 指针 offset 落在哪个 slot(0..count-1),没有柱子时返回 null。 */
export function getBarSlot(offsetX: number, width: number, count: number): number | null {
  if (count === 0 || width <= 0) return null;
  const slotWidth = width / count;
  return Math.max(0, Math.min(count - 1, Math.floor(offsetX / slotWidth)));
}

// Doraemon 定制：柱子几何——默认每带 20 桶（主题设置「延迟/丢包柱子桶数」
// 可改 8–40）、单柱 7px 宽、平时 14px 高、间距 2px、平柱小圆角 1px
// （方头平柱，圆角大了看着像椭圆/胶囊），柱高统一靠颜色编码；
// hover 增饱和并长到约 1.6 倍（22.4px）。20 桶整带 178px，大卡半块放得下、
// 柱宽真达到 7px（旧 24 桶整带 214px 被半块压到约 5–6px）；
// 小视图/mini 半块更窄，桶数上限派生（见下）同样保 7px，窄卡仍自动收缩不溢出。
export const PING_BAR_COUNT = 20;
/** 小视图柱子桶数上限：16 桶整带 142px，半块内柱宽真 7px。 */
export const PING_BAR_COUNT_COMPACT_MAX = 16;
/** mini 柱子桶数上限：12 桶整带 106px，半块内柱宽真 7px。 */
export const PING_BAR_COUNT_MINI_MAX = 12;
export const PING_BAR_WIDTH = 7;
export const PING_BAR_HEIGHT = 14;
export const PING_BAR_GAP = 2;
export const PING_BAR_RADIUS = 1;
export const PING_BAR_HOVER_HEIGHT = 22.4;
export const PING_BAR_STRIP_HEIGHT = 23;

/** 跨 `width` px、含 `count` 根柱子的条形：柱宽封顶 7px、间距 2px，
 *  总宽不足时柱宽收缩，剩余空间居中（offset）。
 *  Doraemon 定制：fill=true 时柱子弹性填满整宽（列表网络列用，列宽随
 *  显隐列伸缩，条长跟着伸缩、不留居中空白；延迟/丢包同宽同几何恒等长）。 */
export function getBarGeometry(
  width: number,
  count: number,
  fill = false,
): { gap: number; barWidth: number; offset: number } {
  const gap = PING_BAR_GAP;
  const n = Math.max(1, count);
  if (fill) {
    return { gap, barWidth: Math.max(1, (width - gap * (n - 1)) / n), offset: 0 };
  }
  const barWidth = Math.max(1, Math.min(PING_BAR_WIDTH, (width - gap * (n - 1)) / n));
  const total = barWidth * n + gap * (n - 1);
  return { gap, barWidth, offset: Math.max(0, (width - total) / 2) };
}

// v1.0.45 性能：健康区 memo 显示值比较。ping 对象每 tick 由实时统计
// spread 新建，默认浅比较每 tick 击穿 memo 整区重渲染；实际显示只有
// 延迟/丢包数值、颜色、桶（引用稳定）、任务标签。数值不变时跳过。
type PingDisplayItem = {
  taskId?: number;
  lastValue: number | null;
  loss: number | null;
  avg?: number | null;
  min?: number | null;
  peak?: number | null;
  max?: number | null;
};
type PingDisplaySeries = {
  taskId?: number;
  label: string;
  ping: PingDisplayItem;
  buckets: unknown;
  latencyColor: string;
  lossColor: string;
};
export function pingDisplayEqual(a: PingDisplayItem, b: PingDisplayItem) {
  return a === b || (
    a.taskId === b.taskId &&
    a.lastValue === b.lastValue &&
    a.loss === b.loss &&
    a.avg === b.avg &&
    a.min === b.min &&
    a.peak === b.peak &&
    a.max === b.max
  );
}
export function pingSeriesDisplayEqual(a: PingDisplaySeries[], b: PingDisplaySeries[]) {
  return a === b || (
    a.length === b.length &&
    a.every((s, i) =>
      s.taskId === b[i].taskId &&
      s.label === b[i].label &&
      s.buckets === b[i].buckets &&
      s.latencyColor === b[i].latencyColor &&
      s.lossColor === b[i].lossColor &&
      pingDisplayEqual(s.ping, b[i].ping))
  );
}
