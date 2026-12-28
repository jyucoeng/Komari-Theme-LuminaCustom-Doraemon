import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PingOverviewBucket } from "@/types/komari";
import {
  pingBucketAnchorPercent,
  pingBucketTooltipColor,
} from "../PingBucketTooltip";
import { latencyBarColor, lossBarColor } from "@/utils/metricTone";
import { formatPingBucketClock, formatPingBucketValue } from "../pingBucketText";

const tooltipSource = readFileSync(
  new URL("../PingBucketTooltip.tsx", import.meta.url),
  "utf8",
);
const nodeCardCss = readFileSync(
  new URL("../../../styles/node-card.css", import.meta.url),
  "utf8",
);

function bucket(partial: Partial<PingOverviewBucket>): PingOverviewBucket {
  return {
    index: 0,
    value: null,
    loss: null,
    total: 0,
    lost: 0,
    startAt: null,
    endAt: null,
    ...partial,
  };
}

describe("参考站 柱子 tooltip", () => {
  it("第一行 HH:MM:SS，第二行延迟/丢包整数去小数点、非整数 2 位", () => {
    const at = new Date(2026, 11, 22, 15, 4, 5).getTime();
    expect(formatPingBucketClock(bucket({ startAt: at }))).toBe("15:04:05");
    expect(formatPingBucketClock(bucket({}))).toBeNull();
    expect(formatPingBucketValue(bucket({ value: 117.4 }), "latency")).toBe("117.40 ms");
    expect(formatPingBucketValue(bucket({ value: 117.6 }), "latency")).toBe("117.60 ms");
    expect(
      formatPingBucketValue(bucket({ loss: 5.6, total: 36, lost: 2 }), "loss"),
    ).toBe("5.60 %");
    expect(formatPingBucketValue(bucket({ loss: 0, total: 10 }), "loss")).toBe("0 %");
    expect(formatPingBucketValue(bucket({ value: 117 }), "latency")).toBe("117 ms");
    expect(formatPingBucketValue(bucket({ total: 3 }), "latency")).toBe("失败");
    expect(formatPingBucketValue(bucket({}), "loss")).toBe("无样本");
  });

  it("无标签/样本数，保留圆点，锚点为柱中心百分比", () => {
    expect(tooltipSource).not.toContain("丢包率");
    expect(tooltipSource).toContain("ping-bucket-tooltip-dot");
    expect(tooltipSource).not.toContain("samples");
    expect(pingBucketAnchorPercent(0, 24)).toBeCloseTo(100 / 48);
    expect(pingBucketAnchorPercent(23, 24)).toBeCloseTo((23.5 / 24) * 100);
  });

  it("样式：近纯白 95%、圆角 8px、最小宽 104px、内边距 7/14、12px 居中、柱顶上方 5px、深色深底白字", () => {
    const block = nodeCardCss.slice(
      nodeCardCss.indexOf(".ping-bucket-tooltip {"),
      nodeCardCss.indexOf(".ping-bucket-tooltip-time"),
    );
    expect(block).toContain("background: rgba(255, 255, 255, 0.95)");
    expect(block).toContain("border-radius: 8px");
    expect(block).toContain("width: max-content");
    expect(block).toContain("min-width: 104px");
    expect(block).toContain("padding: 7px 14px");
    expect(tooltipSource).toContain("clamp(56px, ${anchor}, calc(100% - 56px))");
    expect(block).toContain("font-size: 12px");
    expect(block).toContain("text-align: center");
    expect(block).toContain("bottom: calc(100% + 5px)");
    expect(block).toContain("animation: ping-bucket-tooltip-in");
    expect(nodeCardCss).toContain("@keyframes ping-bucket-tooltip-in");
    expect(nodeCardCss).toContain(
      ':root[data-appearance="dark"] .ping-bucket-tooltip',
    );
  });
});

describe("tooltip 圆点/数值与柱子同色", () => {
  it("延迟读延迟色标、丢包读丢包色标，无数据浅灰", () => {
    const b = (partial: Partial<PingOverviewBucket>): PingOverviewBucket => ({
      index: 0, value: null, loss: null, total: 0, lost: 0,
      startAt: null, endAt: null, ...partial,
    });
    expect(pingBucketTooltipColor(b({ value: 117 }), "latency")).toBe(
      latencyBarColor(117),
    );
    expect(
      pingBucketTooltipColor(b({ loss: 5.6, total: 36 }), "loss"),
    ).toBe(lossBarColor(5.6));
    expect(pingBucketTooltipColor(b({}), "latency")).toBe("var(--progress-bg)");
    // 纯超时（有样本全失败）圆点/数值深红，与柱子同色；可配置覆盖。
    expect(pingBucketTooltipColor(b({ total: 36, lost: 36 }), "latency")).toBe("#991b1b");
    expect(
      pingBucketTooltipColor(b({ total: 36, lost: 36 }), "latency", undefined, undefined, "#450a0a"),
    ).toBe("#450a0a");
    expect(pingBucketTooltipColor(b({ loss: 5.6 }), "loss")).toBe(
      "var(--progress-bg)",
    );
    // 丢包 100% 全丢：tooltip 圆点/数值与柱子同切深红，可配置覆盖。
    expect(pingBucketTooltipColor(b({ loss: 100, total: 36, lost: 36 }), "loss")).toBe("#991b1b");
    expect(
      pingBucketTooltipColor(b({ loss: 100, total: 36, lost: 36 }), "loss", undefined, undefined, "#450a0a"),
    ).toBe("#450a0a");
  });
});
