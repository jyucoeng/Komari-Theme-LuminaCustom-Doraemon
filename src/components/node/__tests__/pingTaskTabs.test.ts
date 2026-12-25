import { describe, expect, it } from "vitest";
import { densePingValue, pingTaskStripColor } from "../PingTaskTabs";
import { DEFAULT_LATENCY_BAR_STOPS, latencyBarColor } from "@/utils/metricTone";

describe("densePingValue", () => {
  it("uses a two-decimal loss percent when the latency sample is missing", () => {
    expect(densePingValue(null, 100)).toEqual({ text: "100.00%", asLoss: true });
    expect(densePingValue(undefined, 2.4)).toEqual({ text: "2.40%", asLoss: true });
  });

  it("keeps the latency number when a sample exists", () => {
    expect(densePingValue(7.2, 100)).toEqual({ text: "7.20", asLoss: false });
    expect(densePingValue(0, 0)).toEqual({ text: "0.00", asLoss: false });
  });

  it("keeps the empty marker when there is no sample and no loss", () => {
    expect(densePingValue(null, 0)).toEqual({ text: "--", asLoss: false });
    expect(densePingValue(null, null)).toEqual({ text: "--", asLoss: false });
  });
});

describe("pingTaskStripColor", () => {
  it("matches the latency bar color, not the loss color (v1.0.49)", () => {
    // 293ms + 丢包 1.64%：底线与延迟柱子同为树叶黄，不再是丢包的绿色。
    expect(pingTaskStripColor(293, 1.64, DEFAULT_LATENCY_BAR_STOPS, "#991b1b")).toBe(
      latencyBarColor(293),
    );
    expect(pingTaskStripColor(293, 1.64, DEFAULT_LATENCY_BAR_STOPS, "#991b1b")).toBe("#edac4e");
    expect(pingTaskStripColor(80, 0, DEFAULT_LATENCY_BAR_STOPS, "#991b1b")).toBe(
      latencyBarColor(80),
    );
  });

  it("is deep red when fully lost with no sample, track color with no data", () => {
    expect(pingTaskStripColor(null, 100, DEFAULT_LATENCY_BAR_STOPS, "#991b1b")).toBe("#991b1b");
    expect(pingTaskStripColor(null, 0, DEFAULT_LATENCY_BAR_STOPS, "#991b1b")).toBe(
      "var(--progress-bg)",
    );
    expect(pingTaskStripColor(null, null, DEFAULT_LATENCY_BAR_STOPS)).toBe("var(--progress-bg)");
  });
});
