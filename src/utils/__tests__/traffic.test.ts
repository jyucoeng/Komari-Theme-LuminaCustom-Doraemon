import { describe, expect, it } from "vitest";
import {
  computeTrafficUsed,
  resolveTrafficUsage,
  trafficTypeLabel,
  trafficTypeShortLabel,
  UNLIMITED_TRAFFIC_LABEL,
  UNLIMITED_TRAFFIC_SYMBOL,
} from "@/utils/traffic";

describe("computeTrafficUsed", () => {
  it("reduces up/down per type", () => {
    expect(computeTrafficUsed("sum", 30, 70)).toBe(100);
    expect(computeTrafficUsed("up", 30, 70)).toBe(30);
    expect(computeTrafficUsed("down", 30, 70)).toBe(70);
    expect(computeTrafficUsed("max", 30, 70)).toBe(70);
    expect(computeTrafficUsed("min", 30, 70)).toBe(30);
  });

  it("defaults to max for empty/unknown (backend gorm default)", () => {
    expect(computeTrafficUsed("", 30, 70)).toBe(70);
    expect(computeTrafficUsed(undefined, 80, 20)).toBe(80);
    expect(computeTrafficUsed(null, 80, 20)).toBe(80);
    expect(computeTrafficUsed("weird", 80, 20)).toBe(80);
  });

  it("is case- and whitespace-insensitive", () => {
    expect(computeTrafficUsed(" SUM ", 30, 70)).toBe(100);
    expect(computeTrafficUsed("Up", 30, 70)).toBe(30);
  });

  it("guards NaN/negative inputs to 0", () => {
    expect(computeTrafficUsed("sum", Number.NaN, 70)).toBe(70);
    expect(computeTrafficUsed("sum", -5, 70)).toBe(70);
    expect(computeTrafficUsed("min", -5, 70)).toBe(0);
  });
});

describe("resolveTrafficUsage", () => {
  it("derives used/remaining/fraction from a limit", () => {
    const usage = resolveTrafficUsage("sum", 30, 70, 200);
    expect(usage.used).toBe(100);
    expect(usage.limit).toBe(200);
    expect(usage.unlimited).toBe(false);
    expect(usage.remaining).toBe(100);
    expect(usage.fraction).toBe(0.5);
  });

  it("reduces by type before measuring against the limit", () => {
    expect(resolveTrafficUsage("max", 30, 70, 200).used).toBe(70);
    expect(resolveTrafficUsage("up", 30, 70, 200).used).toBe(30);
  });

  it("treats limit <= 0 as unlimited", () => {
    const usage = resolveTrafficUsage("sum", 30, 70, 0);
    expect(usage.unlimited).toBe(true);
    expect(usage.remaining).toBe(0);
    expect(usage.fraction).toBe(0);
  });

  it("clamps fraction and remaining when over the limit", () => {
    const usage = resolveTrafficUsage("sum", 150, 100, 200);
    expect(usage.used).toBe(250);
    expect(usage.fraction).toBe(1);
    expect(usage.remaining).toBe(0);
  });
});

describe("trafficTypeLabel", () => {
  it("labels each known type", () => {
    // Doraemon 定制：与后台选项完全一致（总和/取最大/取最小/仅上传/仅下载）
    expect(trafficTypeLabel("up")).toBe("仅上传");
    expect(trafficTypeLabel("down")).toBe("仅下载");
    expect(trafficTypeLabel("sum")).toBe("总和");
    expect(trafficTypeLabel("min")).toBe("取最小");
    expect(trafficTypeLabel("max")).toBe("取最大");
  });

  it("falls back to max label for empty/unknown", () => {
    expect(trafficTypeLabel("")).toBe("取最大");
    expect(trafficTypeLabel(undefined)).toBe("取最大");
  });
});

describe("trafficTypeShortLabel", () => {
  it("卡片口径标签直接显示后台英文原始值 sum/max/min/up/down", () => {
    expect(trafficTypeShortLabel("max")).toBe("max");
    expect(trafficTypeShortLabel("min")).toBe("min");
    expect(trafficTypeShortLabel("sum")).toBe("sum");
    expect(trafficTypeShortLabel("up")).toBe("up");
    expect(trafficTypeShortLabel("down")).toBe("down");
    expect(trafficTypeShortLabel(" SUM ")).toBe("sum");
    expect(trafficTypeShortLabel("Max")).toBe("max");
  });

  it("无口径数据返回空串（卡片不显示标签、不报错）", () => {
    expect(trafficTypeShortLabel("")).toBe("");
    expect(trafficTypeShortLabel(undefined)).toBe("");
    expect(trafficTypeShortLabel(null)).toBe("");
    expect(trafficTypeShortLabel("weird")).toBe("");
  });
});

describe("unlimited traffic display (v1.0.64)", () => {
  it("数值位显示 ∞，悬停/aria 文字说明为「无限流量」", () => {
    expect(UNLIMITED_TRAFFIC_SYMBOL).toBe("∞");
    expect(UNLIMITED_TRAFFIC_LABEL).toBe("无限流量");
    expect(resolveTrafficUsage("max", 10, 20, 0).unlimited).toBe(true);
  });
});
