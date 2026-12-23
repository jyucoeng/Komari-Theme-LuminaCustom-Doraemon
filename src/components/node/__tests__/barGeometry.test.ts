import { describe, expect, it } from "vitest";
import {
  getBarGeometry,
  PING_BAR_COUNT,
  PING_BAR_COUNT_COMPACT_MAX,
  PING_BAR_COUNT_MINI_MAX,
  PING_BAR_GAP,
  PING_BAR_HEIGHT,
  PING_BAR_HOVER_HEIGHT,
  PING_BAR_RADIUS,
  PING_BAR_WIDTH,
  metricBarPaint,
} from "../nodeCardShared";

// Doraemon 定制：柱子几何照参考站 参考站。
describe("参考站 柱子几何", () => {
  it("规格常量：默认 20 桶、7px 宽、14px 高、2px 间距、平柱 1px 圆角", () => {
    expect(PING_BAR_COUNT).toBe(20);
    expect(PING_BAR_COUNT_COMPACT_MAX).toBe(16);
    expect(PING_BAR_COUNT_MINI_MAX).toBe(12);
    expect(PING_BAR_WIDTH).toBe(7);
    expect(PING_BAR_HEIGHT).toBe(14);
    expect(PING_BAR_GAP).toBe(2);
    expect(PING_BAR_RADIUS).toBe(1);
    expect(PING_BAR_HOVER_HEIGHT).toBeCloseTo(PING_BAR_HEIGHT * 1.6);
  });

  it("宽卡柱宽封顶 7px 且整带居中", () => {
    const { gap, barWidth, offset } = getBarGeometry(240, 20);
    expect(gap).toBe(2);
    expect(barWidth).toBe(7);
    expect(offset).toBeCloseTo((240 - (7 * 20 + 2 * 19)) / 2);
  });

  it("默认桶数在各视图半块宽内柱宽真达到 7px", () => {
    // 大卡半块约 178px、小视图约 142px、mini 约 106px 整带正好放下。
    expect(getBarGeometry(178, PING_BAR_COUNT).barWidth).toBe(7);
    expect(getBarGeometry(142, PING_BAR_COUNT_COMPACT_MAX).barWidth).toBe(7);
    expect(getBarGeometry(106, PING_BAR_COUNT_MINI_MAX).barWidth).toBe(7);
  });

  it("列表填满模式柱子弹性占满整宽且两行同几何", () => {
    // Doraemon 定制：fill 时不封顶、不居中，条长随列宽伸缩。
    const { gap, barWidth, offset } = getBarGeometry(220, 12, true);
    expect(offset).toBe(0);
    expect(barWidth * 12 + gap * 11).toBeCloseTo(220);
    expect(barWidth).toBeGreaterThan(PING_BAR_WIDTH);
  });

  it("窄卡柱宽收缩不溢出", () => {
    const { gap, barWidth, offset } = getBarGeometry(120, 20);
    expect(barWidth).toBeLessThan(7);
    expect(offset).toBe(0);
    expect(barWidth * 20 + gap * 19).toBeLessThanOrEqual(120);
  });
});

// Doraemon 定制：进度条达到变红阈值统一红色，阈值主题设置可改、默认 90%。
describe("指标进度条变红阈值", () => {
  it("默认 ≥90% 统一红色，未到阈值保持各自配色", () => {
    expect(metricBarPaint("var(--progress-cpu)", 0.9)).toBe("var(--status-error)");
    expect(metricBarPaint("var(--progress-cpu)", 0.95)).toBe("var(--status-error)");
    expect(metricBarPaint("var(--progress-memory)", 0.875)).toBe("var(--progress-memory)");
    expect(metricBarPaint("var(--progress-memory)", 0.8)).toBe("var(--progress-memory)");
    expect(metricBarPaint("var(--status-success)", Number.NaN)).toBe("var(--status-success)");
  });

  it("自定义阈值生效，非法/缺失回落默认 90", () => {
    expect(metricBarPaint("var(--progress-cpu)", 0.8, 80)).toBe("var(--status-error)");
    expect(metricBarPaint("var(--progress-cpu)", 0.79, 80)).toBe("var(--progress-cpu)");
    expect(metricBarPaint("var(--progress-cpu)", 0.85, Number.NaN)).toBe("var(--progress-cpu)");
    expect(metricBarPaint("var(--progress-cpu)", 0.9, undefined)).toBe("var(--status-error)");
  });
});

import { priceChipSymbol } from "../PriceChipIcon";

// Doraemon 定制：价格胶囊图标按币种。
describe("价格胶囊图标", () => {
  it("$ 价格用 $，免费/¥ 用 ¥", () => {
    expect(priceChipSymbol("$0.79/月")).toBe("$");
    expect(priceChipSymbol("免费")).toBe("¥");
    expect(priceChipSymbol("¥168/年")).toBe("¥");
  });
});
