import { describe, expect, it } from "vitest";
import {
  DEFAULT_LATENCY_BAR_STOPS,
  DEFAULT_LOSS_BAR_STOPS,
  latencyBarColor,
  latencyTextColor,
  lossTextColor,
  latencyHeatColor,
  lossBarColor,
  normalizeLatencyBarStops,
  normalizeLossBarStops,
  normalizeTimeoutBarColor,
  DEFAULT_TIMEOUT_BAR_COLOR,
  lossHeatColor,
  speedRateColor,
  speedRateColorFromBytes,
  trafficQuotaSegmentColor,
  trafficUsageColor,
} from "@/utils/metricTone";

function hue(color: string): number {
  const match = /^hsl\(([\d.]+)/.exec(color);
  if (!match) throw new Error(`not an hsl color: ${color}`);
  return Number(match[1]);
}

function oklchHue(color: string): number {
  const match = /^oklch\([\d.]+ [\d.]+ ([\d.]+)\)$/.exec(color);
  if (!match) throw new Error(`not an oklch color: ${color}`);
  return Number(match[1]);
}


describe("latencyHeatColor", () => {
  it("treats 0ms (sub-millisecond success) as the greenest latency, not neutral", () => {
    // 后端把往返 <1ms 取整成 0；0 是最优延迟,取最绿端(色相 ~145°),不能当无数据画成中性灰。
    const color = latencyHeatColor(0);
    expect(color).not.toBe("var(--text-tertiary)");
    expect(hue(color)).toBeCloseTo(145, 0);
  });

  it("returns neutral only for no data (null/undefined) or loss (negative / non-finite)", () => {
    expect(latencyHeatColor(null)).toBe("var(--text-tertiary)");
    expect(latencyHeatColor(undefined)).toBe("var(--text-tertiary)");
    expect(latencyHeatColor(-1)).toBe("var(--text-tertiary)");
    expect(latencyHeatColor(Number.NaN)).toBe("var(--text-tertiary)");
  });

  it("rotates hue green→red as latency grows", () => {
    expect(hue(latencyHeatColor(0))).toBeGreaterThan(hue(latencyHeatColor(120)));
    expect(hue(latencyHeatColor(120))).toBeGreaterThan(hue(latencyHeatColor(500)));
  });
});

describe("lossHeatColor", () => {
  it("treats 0% loss as the greenest, neutral only for negative / no data", () => {
    expect(hue(lossHeatColor(0))).toBeCloseTo(145, 0);
    expect(lossHeatColor(null)).toBe("var(--text-tertiary)");
    expect(lossHeatColor(-1)).toBe("var(--text-tertiary)");
  });
});

describe("trafficUsageColor", () => {
  it("returns the success token for no usage / unlimited / invalid", () => {
    expect(trafficUsageColor(0)).toBe("var(--status-success)");
    expect(trafficUsageColor(null)).toBe("var(--status-success)");
    expect(trafficUsageColor(Number.NaN)).toBe("var(--status-success)");
  });

  it("stays green while at least half the quota remains", () => {
    // used ≤ 50% 时处于绿色区(约 140–150°),健康配额不会被误显示成警告色
    expect(hue(trafficUsageColor(0.1))).toBeGreaterThan(140);
    expect(hue(trafficUsageColor(0.5))).toBeGreaterThan(140);
  });

  it("actually reaches red near the limit — the regression it fixes", () => {
    // 以前 85% 以下根本到不了红色(hue ≲ 15°),整个常用区间都只是绿→浅绿
    expect(hue(trafficUsageColor(0.95))).toBeLessThan(20);
    expect(hue(trafficUsageColor(1))).toBeLessThan(12);
  });

  it("warms monotonically (hue never increases) as usage climbs", () => {
    let prev = Number.POSITIVE_INFINITY;
    for (let f = 0.05; f <= 1.0001; f += 0.05) {
      const h = hue(trafficUsageColor(Math.min(f, 1)));
      expect(h).toBeLessThanOrEqual(prev + 1e-6);
      prev = h;
    }
  });
});

describe("trafficQuotaSegmentColor", () => {
  it("returns OKLCH and holds solid green across the short safe zone", () => {
    // 按位置取色,所以每段颜色固定、与填充量无关。绿色保持区很短(约 10%),避免绿色占主导,
    // 过了这段 hue 就往黄色下降
    expect(trafficQuotaSegmentColor(0)).toBe("oklch(0.7200 0.1600 150.00)");
    expect(trafficQuotaSegmentColor(0.05)).toBe("oklch(0.7200 0.1600 150.00)");
    expect(oklchHue(trafficQuotaSegmentColor(0.3))).toBeLessThan(128);
  });

  it("rotates the OKLCH hue green→yellow→orange→red so the zones stay distinct", () => {
    expect(oklchHue(trafficQuotaSegmentColor(0.03))).toBeGreaterThan(145); // 绿
    expect(oklchHue(trafficQuotaSegmentColor(0.44))).toBeGreaterThan(95); // 黄
    expect(oklchHue(trafficQuotaSegmentColor(0.44))).toBeLessThan(125);
    expect(oklchHue(trafficQuotaSegmentColor(0.72))).toBeLessThan(70); // 橙
    expect(oklchHue(trafficQuotaSegmentColor(1))).toBeLessThan(35); // 红
  });

  it("warms monotonically — OKLCH hue never rises with position", () => {
    let prev = Number.POSITIVE_INFINITY;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const h = oklchHue(trafficQuotaSegmentColor(Math.min(p, 1)));
      expect(h).toBeLessThanOrEqual(prev + 1e-6);
      prev = h;
    }
  });

  it("clamps positions outside 0..1", () => {
    expect(trafficQuotaSegmentColor(-1)).toBe(trafficQuotaSegmentColor(0));
    expect(trafficQuotaSegmentColor(2)).toBe(trafficQuotaSegmentColor(1));
  });
});

describe("speedRateColor", () => {
  it("maps each rate-unit tier to its own heat token (B→KB→MB→GB+)", () => {
    expect(speedRateColor("KB/s")).toBe("var(--speed-low)");
    expect(speedRateColor("MB/s")).toBe("var(--speed-high)");
    expect(speedRateColor("GB/s")).toBe("var(--speed-max)");
    // TB/s·PB/s 现实到不了,并入急速顶档(--speed-max)而非各占一档。
    expect(speedRateColor("TB/s")).toBe("var(--speed-max)");
    expect(speedRateColor("PB/s")).toBe("var(--speed-max)");
  });

  it("maps idle (B/s) to its own 超低速 tier, only unknown units go neutral", () => {
    expect(speedRateColor("B/s")).toBe("var(--speed-idle)");
    expect(speedRateColor("")).toBe("var(--text-tertiary)");
  });

  it("speedRateColorFromBytes routes raw bytes/sec through the unit tier", () => {
    expect(speedRateColorFromBytes(0)).toBe("var(--speed-idle)");
    expect(speedRateColorFromBytes(5 * 1024 * 1024)).toBe("var(--speed-high)");
  });
});

// Doraemon 定制：延迟柱子色标可配置（主题设置「延迟柱子配色」）。
describe("latencyBarColor / normalizeLatencyBarStops", () => {
  it("defaults match the tuned gradient stops", () => {
    expect(DEFAULT_LATENCY_BAR_STOPS).toEqual([
      { ms: 100, color: "#5da894" },
      { ms: 200, color: "#2fbf71" },
      { ms: 250, color: "#a8e063" },
      { ms: 300, color: "#f6c453" },
      { ms: 400, color: "#e8a04c" },
      { ms: 550, color: "#f45b6b" },
      { ms: 650, color: "#e60012" }, // 大红档
    ]);
    expect(latencyBarColor(30)).toBe("#5da894"); // ≤首色标取端点色
    // v1.0.58 新分档渐变：100 青绿、200 绿、250 黄绿、300 黄、
    // 400 橙、550 玫红、650 大红，档位之间线性插值。
    expect(latencyBarColor(100)).toBe("#5da894");
    expect(latencyBarColor(182)).toBe("#37bb77"); // 接近绿
    expect(latencyBarColor(200)).toBe("#2fbf71");
    expect(latencyBarColor(250)).toBe("#a8e063");
    expect(latencyBarColor(293)).toBe("#ebc855");
    expect(latencyBarColor(300)).toBe("#f6c453");
    expect(latencyBarColor(400)).toBe("#e8a04c");
    expect(latencyBarColor(550)).toBe("#f45b6b");
    expect(latencyBarColor(650)).toBe("#e60012"); // 大红档
    expect(latencyBarColor(999)).toBe("#e60012"); // ≥末色标取端点色
    expect(latencyBarColor(null)).toBe("var(--progress-bg)");
  });

  it("honors custom stops and interpolates between them", () => {
    const stops = normalizeLatencyBarStops([
      { ms: 0, color: "#000000" },
      { ms: 100, color: "#ffffff" },
    ]);
    // 其余 5 项回落默认并参与排序，0–100 段中点为黑白中灰。
    expect(latencyBarColor(50, stops)).toBe("#808080");
    expect(latencyBarColor(0, stops)).toBe("#000000");
  });

  it("sorts out-of-order thresholds, clamps, and falls back on invalid values", () => {
    const stops = normalizeLatencyBarStops([
      { ms: 300, color: "FF0000" }, // 无 # 也接受，颜色跟着阈值走
      { ms: -5, color: "not-a-color" }, // 阈值夹到 0，颜色非法回落默认
      { ms: Number.NaN, color: "#123456" }, // 阈值非法回落默认 250
    ]);
    expect(stops.map((stop) => stop.ms)).toEqual([0, 250, 300, 301, 400, 550, 650]); // 与默认 300 重复的档强制递增
    expect(stops[0].color).toBe("#2fbf71"); // 原第 2 项默认色
    expect(stops[2].color).toBe("#ff0000");
    expect(stops[6]).toEqual({ ms: 650, color: "#e60012" }); // 旧配置无第7项用默认大红
    // 重复阈值强制严格递增，插值区间不为零。
    const dup = normalizeLatencyBarStops([{ ms: 100 }, { ms: 100 }]);
    const msList = dup.map((stop) => stop.ms);
    expect(new Set(msList).size).toBe(msList.length);
  });
});

// Doraemon 定制：丢包柱子色标可配置（主题设置「丢包柱子配色」），
// 默认值与延迟柱子同一套颜色顺序，删除配置/留空回落内置兜底。
describe("lossBarColor / normalizeLossBarStops", () => {
  it("defaults match the latency color sequence", () => {
    expect(DEFAULT_LOSS_BAR_STOPS).toEqual([
      { percent: 0, color: "#5da894" },
      { percent: 1, color: "#2fbf71" },
      { percent: 3, color: "#a8e063" },
      { percent: 5, color: "#f6c453" },
      { percent: 8, color: "#e8a04c" },
      { percent: 10, color: "#f45b6b" },
      { percent: 30, color: "#e60012" }, // 大红档
    ]);
    expect(lossBarColor(0)).toBe("#5da894");
    expect(lossBarColor(5)).toBe("#f6c453");
    expect(lossBarColor(8)).toBe("#e8a04c"); // 橙色过渡档，不再黄直接跳玫红
    expect(lossBarColor(10)).toBe("#f45b6b");
    expect(lossBarColor(30)).toBe("#e60012"); // 大红档
    expect(lossBarColor(99.99)).toBe("#e60012"); // 未全丢仍大红封顶
    expect(lossBarColor(100)).toBe("#991b1b"); // 100% 全丢切最后一档深红（同超时色）
    expect(lossBarColor(100, undefined, "#450a0a")).toBe("#450a0a"); // 全丢深红跟随 timeoutBarColor 设置
    expect(lossBarColor(null)).toBe("var(--progress-bg)"); // 无数据浅灰
  });

  it("honors custom stops and interpolates between them", () => {
    const stops = normalizeLossBarStops([
      { percent: 0, color: "#000000" },
      { percent: 10, color: "#ffffff" },
      { percent: 20, color: "#ffffff" },
      { percent: 30, color: "#ffffff" },
      { percent: 40, color: "#ffffff" },
      { percent: 50, color: "#ffffff" },
      { percent: 60, color: "#ffffff" },
    ]);
    expect(lossBarColor(5, stops)).toBe("#808080"); // 0–10 段中点黑白中灰
    expect(lossBarColor(0, stops)).toBe("#000000");
  });

  it("falls back to built-in defaults when config is deleted/blank/invalid", () => {
    // 整组删除（undefined / 空数组）→ 全部内置默认。
    expect(normalizeLossBarStops(undefined)).toEqual([...DEFAULT_LOSS_BAR_STOPS]);
    expect(normalizeLossBarStops([])).toEqual([...DEFAULT_LOSS_BAR_STOPS]);
    expect(normalizeLossBarStops(null)).toEqual([...DEFAULT_LOSS_BAR_STOPS]);
    // 单项留空（空字符串阈值/颜色）→ 该项回落默认，不会被当成阈值 0。
    const blank = normalizeLossBarStops([
      { percent: "", color: "" },
      { percent: "  ", color: "bad" },
    ]);
    expect(blank).toEqual([...DEFAULT_LOSS_BAR_STOPS]);
  });

  it("sorts out-of-order thresholds, clamps to 0–100, keeps decimals", () => {
    const stops = normalizeLossBarStops([
      { percent: 50, color: "FF0000" }, // 无 # 也接受，颜色跟着阈值走
      { percent: -5, color: "not-a-color" }, // 夹到 0，颜色非法回落默认
      { percent: 5.6, color: "#123456" }, // 小数阈值保留
      { percent: 999, color: "#0000ff" }, // 夹到 100
    ]);
    expect(stops.map((stop) => stop.percent)).toEqual([0, 5.6, 8, 10, 30, 50, 100]);
    expect(stops[0].color).toBe("#2fbf71"); // 原第 2 项默认色
    expect(stops[4]).toEqual({ percent: 30, color: "#e60012" }); // 旧配置无第7项用默认大红
    expect(stops[6].color).toBe("#0000ff");
    // 重复阈值强制严格递增，插值区间不为零。
    const dup = normalizeLossBarStops([{ percent: 10 }, { percent: 10 }]);
    const pctList = dup.map((stop) => stop.percent);
    expect(new Set(pctList).size).toBe(pctList.length);
  });
});

describe("normalizeTimeoutBarColor", () => {
  it("defaults to deep red deeper than big red, empty/invalid falls back", () => {
    // 纯超时默认深红 #991b1b，比大红 #e60012 还深。
    expect(DEFAULT_TIMEOUT_BAR_COLOR).toBe("#991b1b");
    expect(normalizeTimeoutBarColor(undefined)).toBe("#991b1b"); // 旧配置无此键
    expect(normalizeTimeoutBarColor("")).toBe("#991b1b"); // 留空兜底
    expect(normalizeTimeoutBarColor("nope")).toBe("#991b1b"); // 非法兜底
    expect(normalizeTimeoutBarColor("7F1D1D")).toBe("#7f1d1d"); // 自定义（无 # 也可）
  });
});

describe("latency/loss text colors (fixed, no tiers)", () => {
  it("latency and loss numbers share the metric number color", () => {
    // Doraemon 定制：数字统一色不随数值变色（深色白/浅色深色字由 token 决定），柱子颜色不变。
    for (const ms of [0, 50, 187, 300, 999])
      expect(latencyTextColor(ms)).toBe("var(--metric-number-color)");
    for (const pct of [0, 5, 11.5, 60, 100])
      expect(lossTextColor(pct)).toBe("var(--metric-number-color)");
    expect(latencyTextColor(null)).toBe("var(--text-tertiary)");
    expect(lossTextColor(undefined)).toBe("var(--text-tertiary)");
  });
});
