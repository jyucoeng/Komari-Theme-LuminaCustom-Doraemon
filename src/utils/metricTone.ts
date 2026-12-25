import { clamp, toHsl, toOklch } from "@/utils/hsl";
import { formatByteRate } from "@/utils/format";

// latency 与 loss 共用五段 HSL 热力渐变，只使用不同阈值。
const HEAT_RAMP_SEGMENTS = [
  (t: number) => toHsl(145 - 18 * t, 62 + 8 * t, 48 + 3 * t),
  (t: number) => toHsl(127 - 47 * t, 70 + 6 * t, 51 + 1 * t),
  (t: number) => toHsl(80 - 30 * t, 76 + 6 * t, 52 + 1 * t),
  (t: number) => toHsl(50 - 20 * t, 82 + 4 * t, 53 - 1 * t),
  (t: number) => toHsl(30 - 24 * t, 86 - 2 * t, 52 - 8 * t),
];

// `bounds` 为前 4 段的上界(升序),`tailSpan` 是末段(最后上界往上)的归一化跨度。
function heatRamp(
  value: number,
  bounds: [number, number, number, number],
  tailSpan: number,
): string {
  const [b0, b1, b2, b3] = bounds;
  if (value <= b0) return HEAT_RAMP_SEGMENTS[0](clamp(value / b0, 0, 1));
  if (value <= b1) return HEAT_RAMP_SEGMENTS[1](clamp((value - b0) / (b1 - b0), 0, 1));
  if (value <= b2) return HEAT_RAMP_SEGMENTS[2](clamp((value - b1) / (b2 - b1), 0, 1));
  if (value <= b3) return HEAT_RAMP_SEGMENTS[3](clamp((value - b2) / (b3 - b2), 0, 1));
  return HEAT_RAMP_SEGMENTS[4](clamp((value - b3) / tailSpan, 0, 1));
}

export function latencyHeatColor(ms: number | null | undefined): string {
  // 0ms 表示亚毫秒成功探测；仅无样本和负值回退中性色。
  if (ms == null || !Number.isFinite(ms) || ms < 0) {
    return "var(--text-tertiary)";
  }
  return heatRamp(ms, [100, 150, 220, 340], 340); // v1.0.49 与柱子色标同放宽
}

// CPU 使用率热力色，供 24 小时历史条按格着色：低负载保持中性绿，
// 越接近满载越暖，让一天里的尖峰在密集的小格子里也能跳出来。
// 卡片上那条当前值进度条仍用平铺的 --progress-cpu，两者用途不同：
// 一个读"现在多少"，一个读"哪一段不对劲"。
export function cpuHeatColor(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct) || pct < 0) {
    return "var(--text-tertiary)";
  }
  return heatRamp(pct, [50, 70, 85, 95], 100);
}

// 流量使用率：0–50% 保持绿色，之后随配额耗尽转为琥珀和红色。
export function trafficUsageColor(fraction: number | null | undefined): string {
  if (fraction == null || !Number.isFinite(fraction) || fraction <= 0) {
    return "var(--status-success)";
  }

  const f = clamp(fraction, 0, 1);

  if (f <= 0.5) {
    const t = clamp(f / 0.5, 0, 1);
    return toHsl(150 - 6 * t, 58 + 4 * t, 46 + 2 * t);
  }

  if (f <= 0.78) {
    const t = clamp((f - 0.5) / 0.28, 0, 1);
    return toHsl(144 - 104 * t, 62 + 20 * t, 48 + 4 * t);
  }

  const t = clamp((f - 0.78) / 0.22, 0, 1);
  return toHsl(40 - 34 * t, 82 + 4 * t, 52 - 6 * t);
}

// 按条上绝对位置在 OKLCH 中插值；紧凑卡的 CSS 光谱镜像同一组色标。
const TRAFFIC_QUOTA_STOPS = [
  { pos: 0, l: 0.72, c: 0.16, h: 150 }, // 绿
  { pos: 0.1, l: 0.72, c: 0.16, h: 150 }, // 保持绿(短)
  { pos: 0.28, l: 0.8, c: 0.18, h: 128 }, // 黄绿
  { pos: 0.44, l: 0.86, c: 0.18, h: 110 }, // 黄(亮度峰值)
  { pos: 0.58, l: 0.8, c: 0.18, h: 85 }, // 琥珀黄
  { pos: 0.72, l: 0.72, c: 0.19, h: 62 }, // 橙
  { pos: 0.86, l: 0.65, c: 0.21, h: 40 }, // 红橙
  { pos: 1, l: 0.6, c: 0.22, h: 27 }, // 红
];

export function trafficQuotaSegmentColor(pos: number): string {
  const p = clamp(pos, 0, 1);
  for (let i = 0; i < TRAFFIC_QUOTA_STOPS.length - 1; i++) {
    const a = TRAFFIC_QUOTA_STOPS[i];
    const b = TRAFFIC_QUOTA_STOPS[i + 1];
    if (p >= a.pos && p <= b.pos) {
      const t = b.pos === a.pos ? 0 : (p - a.pos) / (b.pos - a.pos);
      return toOklch(a.l + (b.l - a.l) * t, a.c + (b.c - a.c) * t, a.h + (b.h - a.h) * t);
    }
  }
  return toOklch(0.6, 0.22, 27);
}

// 速率按 B/KB/MB/GB 四档着色，TB/PB 沿用最高档。
const SPEED_RATE_COLOR: Record<string, string> = {
  "B/s": "var(--speed-idle)",
  "KB/s": "var(--speed-low)",
  "MB/s": "var(--speed-high)",
  "GB/s": "var(--speed-max)",
  "TB/s": "var(--speed-max)",
  "PB/s": "var(--speed-max)",
};

export function speedRateColor(unit: string): string {
  return SPEED_RATE_COLOR[unit] ?? "var(--text-tertiary)";
}

export function speedRateColorFromBytes(bytesPerSec: number): string {
  return speedRateColor(formatByteRate(bytesPerSec).unit);
}

export function lossHeatColor(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct) || pct < 0) {
    return "var(--text-tertiary)";
  }
  return heatRamp(pct, [1, 3, 5, 10], 20);
}

// ─── Doraemon 定制：柱子渐变色与数字五档色 ─────────────────────────────────
// 原自定义 Body 第 12/18 项的配色原生搬入：柱子参考 参考站 的
// 渐变（按数值在色标间插值），卡片数字用用户定的五档色，两者分开，
// tooltip 数字则固定黑/白不随数值变色（见 PingBucketTooltip）。

type Rgb = { r: number; g: number; b: number };

function hexToRgb(hex: string): Rgb {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const part = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** 在色标表 [(数值, 颜色), ...] 上按数值线性插值，超出两端取端点色。 */
function gradientColor(value: number, stops: ReadonlyArray<readonly [number, string]>): string {
  if (value <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (value <= stops[i][0]) {
      const [v0, c0] = stops[i - 1];
      const [v1, c1] = stops[i];
      const t = v1 === v0 ? 0 : (value - v0) / (v1 - v0);
      const a = hexToRgb(c0);
      const b = hexToRgb(c1);
      return rgbToHex({
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t,
      });
    }
  }
  return stops[stops.length - 1][1];
}

// 延迟柱渐变默认色标（v1.0.49 放宽：很多节点常年在 250ms 左右，300 以下
// 不变红）：≤50 深青绿 → 100 鲜绿 → 150 黄绿 → 200 黄 → 340 橙 →
// 450 玫红 → ≥650 大红（比玫红更红）；250–300 落在黄→橙插值段，
// 是树叶黄（金黄偏橙），293ms 也不再玫红。主题设置「延迟柱子配色」可改每个色标的阈值与颜色，
// 缺失/非法时回落这里（见 normalizeLatencyBarStops）。
export interface LatencyBarStop {
  /** 色标阈值（ms）：延迟到此值时柱子正好是 color，色标之间线性插值。 */
  ms: number;
  /** 6 位十六进制颜色，如 #5da894。 */
  color: string;
}

export const DEFAULT_LATENCY_BAR_STOPS: readonly LatencyBarStop[] = [
  { ms: 50, color: "#5da894" },
  { ms: 100, color: "#2fbf71" },
  { ms: 150, color: "#a8e063" },
  { ms: 200, color: "#f6c453" },
  { ms: 340, color: "#e8a04c" },
  { ms: 450, color: "#f45b6b" },
  { ms: 650, color: "#e60012" }, // 大红档
];

/** 归一化单个色标颜色：接受 #rrggbb / rrggbb，非法返回 null。 */
function normalizeStopColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return match ? `#${match[1].toLowerCase()}` : null;
}

/**
 * 解析色标阈值：数字或数字字符串才算数；留空（空字符串/null/undefined，
 * 即用户删掉配置或清空输入框）与非法值返回 null，由调用方回落内置默认。
 * 注意 Number("") === 0，必须先挡空字符串，否则留空会被当成阈值 0。
 */
function parseStopThreshold(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** 阈值升序排序（颜色跟着自己的阈值走）并强制严格递增，防止插值区间为零/倒挂。 */
function sortStopsStrict<T extends { color: string }>(
  stops: T[],
  get: (stop: T) => number,
  set: (stop: T, value: number) => void,
  step: number,
  max: number,
): T[] {
  stops.sort((a, b) => get(a) - get(b));
  for (let i = 1; i < stops.length; i++) {
    if (get(stops[i]) <= get(stops[i - 1])) set(stops[i], get(stops[i - 1]) + step);
  }
  // 末项被顶过上限时从后往前压回，保证全部落在 [0, max] 内且仍严格递增。
  if (get(stops[stops.length - 1]) > max) {
    set(stops[stops.length - 1], max);
    for (let i = stops.length - 2; i >= 0; i--) {
      if (get(stops[i]) >= get(stops[i + 1])) set(stops[i], get(stops[i + 1]) - step);
    }
  }
  return stops;
}

/**
 * 把主题设置里的 7 个延迟色标归一化成可插值的色标表：
 * - 每项缺失/留空/非法（阈值非数字、颜色非 6 位 hex）时该项回落默认色标；
 * - 阈值夹到 0–10000ms 并四舍五入；
 * - 按阈值升序排序，再强制严格递增（至少差 1ms）。
 */
export function normalizeLatencyBarStops(
  input:
    | ReadonlyArray<{ ms?: number | string | null; color?: string | null } | null | undefined>
    | null
    | undefined,
): LatencyBarStop[] {
  const stops = DEFAULT_LATENCY_BAR_STOPS.map((fallback, index) => {
    const raw = input?.[index];
    const parsedMs = parseStopThreshold(raw?.ms);
    return {
      ms:
        parsedMs == null
          ? fallback.ms
          : Math.min(10000, Math.max(0, Math.round(parsedMs))),
      color: normalizeStopColor(raw?.color) ?? fallback.color,
    };
  });
  return sortStopsStrict(
    stops,
    (stop) => stop.ms,
    (stop, value) => {
      stop.ms = value;
    },
    1,
    10000,
  );
}

// 丢包柱渐变默认色标（参考延迟柱子的颜色等级，同一套颜色顺序改顺）：
// 0% 深青绿 → 1% 鲜绿 → 3% 黄绿 → 5% 黄 → 8% 橙 → 10% 玫红 →
// ≥30% 大红封顶（100% 全丢另切深红，见 lossBarColor），颜色与延迟色标一一对应，中间多一档橙色
// 过渡，不再从黄直接跳玫红。主题设置「丢包柱子配色」可改每个色标的
// 阈值与颜色，默认值已填在 manifest 里；删除配置/留空/非法时回落这里
// 的内置兜底（见 normalizeLossBarStops）。
export interface LossBarStop {
  /** 色标阈值（丢包率 %）：丢包到此值时柱子正好是 color，色标之间线性插值。 */
  percent: number;
  /** 6 位十六进制颜色，如 #5da894。 */
  color: string;
}

export const DEFAULT_LOSS_BAR_STOPS: readonly LossBarStop[] = [
  { percent: 0, color: "#5da894" },
  { percent: 1, color: "#2fbf71" },
  { percent: 3, color: "#a8e063" },
  { percent: 5, color: "#f6c453" },
  { percent: 8, color: "#e8a04c" },
  { percent: 10, color: "#f45b6b" },
  { percent: 30, color: "#e60012" }, // 大红档
];

/**
 * 把主题设置里的 7 个丢包色标归一化成可插值的色标表，规则同延迟色标：
 * 每项缺失/留空/非法回落内置默认，阈值夹到 0–100%（保留两位小数，
 * 方便填 5.6 这类实测值），升序排序并强制严格递增（至少差 0.1%）。
 */
export function normalizeLossBarStops(
  input:
    | ReadonlyArray<{ percent?: number | string | null; color?: string | null } | null | undefined>
    | null
    | undefined,
): LossBarStop[] {
  const stops = DEFAULT_LOSS_BAR_STOPS.map((fallback, index) => {
    const raw = input?.[index];
    const parsed = parseStopThreshold(raw?.percent);
    return {
      percent:
        parsed == null
          ? fallback.percent
          : Math.min(100, Math.max(0, Math.round(parsed * 100) / 100)),
      color: normalizeStopColor(raw?.color) ?? fallback.color,
    };
  });
  return sortStopsStrict(
    stops,
    (stop) => stop.percent,
    (stop, value) => {
      stop.percent = Math.round(value * 100) / 100;
    },
    0.1,
    100,
  );
}

// Doraemon 定制：纯超时柱颜色（有样本但全部失败）默认深红 #991b1b，
// 比 650ms 大红 #e60012 还深，一眼和「很慢」区分；无样本仍浅灰。
// 主题设置「延迟柱子配色」timeoutBarColor 可改，留空/非法回落这里。
export const DEFAULT_TIMEOUT_BAR_COLOR = "#991b1b";

// Doraemon 定制：卡片指标进度条（CPU/内存/硬盘/流量等）变红阈值，
// 主题设置「配色」metricBarRedThresholdPct 可改，默认 90（%），
// 即指标达到 90% 及以上统一红色，未到保持各自配色。
export const DEFAULT_METRIC_BAR_RED_THRESHOLD_PCT = 90;

/** 归一化指标变红阈值：接受数字/数字字符串，留空/非法回落默认 90，夹到 1–100。 */
export function normalizeMetricBarRedThresholdPct(value: unknown): number {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_METRIC_BAR_RED_THRESHOLD_PCT;
  return Math.min(100, Math.max(1, parsed));
}

/** 归一化超时柱颜色：接受 #rrggbb / rrggbb，留空/非法回落默认深红。 */
export function normalizeTimeoutBarColor(value: unknown): string {
  return normalizeStopColor(value) ?? DEFAULT_TIMEOUT_BAR_COLOR;
}

/** 延迟柱子颜色（无数据由调用方给浅灰轨道色）；stops 来自主题设置，缺省用默认色标。 */
export function latencyBarColor(
  ms: number | null | undefined,
  stops: readonly LatencyBarStop[] = DEFAULT_LATENCY_BAR_STOPS,
): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "var(--progress-bg)";
  return gradientColor(
    ms,
    stops.map((stop) => [stop.ms, stop.color] as const),
  );
}

/**
 * 丢包柱子颜色（无数据由调用方给浅灰轨道色）；stops 来自主题设置，缺省用内置默认色标。
 * Doraemon 定制：丢包 100%（全丢）切最后一档深红，与延迟纯超时同色
 * （fullLossColor 跟随主题设置 timeoutBarColor，缺省默认深红 #991b1b），
 * 和 ≥30% 的大红 #e60012 区分，一眼看出是全丢而不是丢得多。
 */
export function lossBarColor(
  pct: number | null | undefined,
  stops: readonly LossBarStop[] = DEFAULT_LOSS_BAR_STOPS,
  fullLossColor: string = DEFAULT_TIMEOUT_BAR_COLOR,
): string {
  if (pct == null || !Number.isFinite(pct) || pct < 0) return "var(--progress-bg)";
  if (pct >= 100) return fullLossColor;
  return gradientColor(
    pct,
    stops.map((stop) => [stop.percent, stop.color] as const),
  );
}

// Doraemon 定制：延迟/丢包数字统一主文字色，不再按数值变色、也不再橙/绿分色——
// 深色纯白（--metric-number-color: #ffffff）、浅色深色字保证可读；
// 柱子渐变色标不变，字号不变。
export const LATENCY_TEXT_COLOR = "var(--metric-number-color)";
export const LOSS_TEXT_COLOR = "var(--metric-number-color)";

/** 卡片延迟数字统一色：深色白、浅色深色字（无样本仍三级灰）。 */
export function latencyTextColor(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "var(--text-tertiary)";
  return LATENCY_TEXT_COLOR;
}

/** 卡片丢包数字统一色：深色白、浅色深色字（无样本仍三级灰）。 */
export function lossTextColor(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct) || pct < 0) return "var(--text-tertiary)";
  return LOSS_TEXT_COLOR;
}

/**
 * hover 时把柱子颜色往同色相更饱和方向推（远离灰度均值），不变白。
 * factor>1 增饱和；非 hex 颜色原样返回。
 */
export function saturateColor(color: string, factor = 1.45): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const { r, g, b } = hexToRgb(color);
  const gray = 0.299 * r + 0.587 * g + 0.114 * b;
  return rgbToHex({
    r: gray + (r - gray) * factor,
    g: gray + (g - gray) * factor,
    b: gray + (b - gray) * factor,
  });
}
