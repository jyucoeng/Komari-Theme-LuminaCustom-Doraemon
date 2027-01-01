import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatBytes,
  formatCapacityPair,
  formatByteRate,
  formatByteRateLabel,
  formatOverviewBytes,
  formatNumber,
  formatOverviewByteRate,
  formatOverviewByteRateLabel,
  formatExpireDays,
  formatTrafficRateLabel,
  formatUptimeDays,
  formatUptimeDetailed,
  getExpireDaysRemaining,
  parseTags,
  resolveExpireTimestamp,
  trimFixed,
} from "@/utils/format";

const KB = 1024;
const MB = 1024 * 1024;
const GB = 1024 * 1024 * 1024;
const TB = 1024 * GB;

describe("formatBytes", () => {
  it("returns '0 B' for empty / non-positive / non-finite input", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(null)).toBe("0 B");
    expect(formatBytes(undefined)).toBe("0 B");
    expect(formatBytes(-5)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
    // 防回归:Infinity 不能输出成 "Infinity PB"
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe("0 B");
  });

  it("raw bytes integer drops decimals", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1023)).toBe("1023 B");
  });

  it("scales up, integer drops decimals", () => {
    expect(formatBytes(KB)).toBe("1 KB");
    expect(formatBytes(1.5 * KB)).toBe("1.50 KB");
    expect(formatBytes(MB)).toBe("1 MB");
    expect(formatBytes(100 * MB)).toBe("100 MB");
    expect(formatBytes(2.5 * GB)).toBe("2.50 GB");
  });

  // Doraemon 定制 v1.0.26：全站数值整数去小数点、非整数 2 位。
  it("keeps exactly integer drops decimals at GB / TB scale", () => {
    expect(formatBytes(823.4 * GB)).toBe("823.40 GB");
    expect(formatBytes(823.9 * GB)).toBe("823.90 GB");
    expect(formatBytes(45.23 * GB)).toBe("45.23 GB");
    expect(formatBytes(1.843 * TB)).toBe("1.84 TB");
    expect(formatBytes(12.34 * TB)).toBe("12.34 TB");
    expect(formatBytes(640 * GB)).toBe("640 GB");
    expect(formatBytes(2 * TB)).toBe("2 TB");
  });
});

describe("formatTrafficRate", () => {
  it("returns a zeroed bps label for non-positive / non-finite input", () => {
    expect(formatTrafficRateLabel(0)).toBe("0 bps");
    expect(formatTrafficRateLabel(null)).toBe("0 bps");
    expect(formatTrafficRateLabel(Number.POSITIVE_INFINITY)).toBe("0 bps");
  });

  it("converts bytes/sec to bit-rate units", () => {
    // 1 MB/s = 8 Mbps
    expect(formatTrafficRateLabel(1_000_000)).toBe("8 Mbps");
    // 125 MB/s = 1 Gbps
    expect(formatTrafficRateLabel(125_000_000)).toBe("1 Gbps");
  });
});

describe("formatByteRate / formatByteRateLabel", () => {
  it("returns a zeroed B/s display for non-positive / non-finite input", () => {
    expect(formatByteRate(0)).toEqual({ value: "0", unit: "B/s" });
    expect(formatByteRate(null)).toEqual({ value: "0", unit: "B/s" });
    expect(formatByteRate(Number.POSITIVE_INFINITY)).toEqual({ value: "0", unit: "B/s" });
  });

  it("uses the byte (1024) ladder suffixed with /s", () => {
    expect(formatByteRate(512)).toEqual({ value: "512", unit: "B/s" });
    expect(formatByteRateLabel(KB)).toBe("1 KB/s");
    expect(formatByteRateLabel(MB)).toBe("1 MB/s");
    expect(formatByteRateLabel(2.5 * GB)).toBe("2.50 GB/s");
  });
});

// Doraemon 定制 v1.0.26：总览数值整数去小数点、非整数 2 位。
describe("formatOverviewBytes / formatOverviewByteRate", () => {
  it("always keeps exactly integer drops decimals", () => {
    expect(formatOverviewBytes(1.473 * TB)).toBe("1.47 TB");
    expect(formatOverviewBytes(751.8 * GB)).toBe("751.80 GB");
    expect(formatOverviewBytes(756.1 * GB)).toBe("756.10 GB");
    expect(formatOverviewBytes(2 * TB)).toBe("2 TB");
    expect(formatOverviewBytes(512)).toBe("512 B");
    expect(formatOverviewByteRate(853.7 * KB)).toEqual({ value: "853.70", unit: "KB/s" });
    expect(formatOverviewByteRateLabel(458 * KB)).toBe("458 KB/s");
  });

  it("zeroes empty / non-finite input with integer drops decimals", () => {
    expect(formatOverviewBytes(0)).toBe("0 B");
    expect(formatOverviewBytes(null)).toBe("0 B");
    expect(formatOverviewBytes(Number.POSITIVE_INFINITY)).toBe("0 B");
    expect(formatOverviewByteRate(0)).toEqual({ value: "0", unit: "B/s" });
  });

  it("promotes a unit when rounding to integer drops decimals reaches 1024", () => {
    expect(formatOverviewBytes(1023.999 * KB)).toBe("1 MB");
  });
});

describe("finite formatting", () => {
  it("does not expose non-finite values", () => {
    expect(trimFixed(Number.POSITIVE_INFINITY, 1)).toBe("0");
    expect(formatUptimeDays(Number.POSITIVE_INFINITY)).toEqual({ value: "—", unit: "" });
    expect(formatUptimeDetailed(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("详情页运行时长写全天/时/分", () => {
    expect(formatUptimeDetailed(158 * 86400 + 3 * 3600 + 20 * 60)).toBe("158天 3小时 20分钟");
    expect(formatUptimeDetailed(86400 + 23 * 3600 + 23 * 60)).toBe("1天 23小时 23分钟");
    expect(formatUptimeDetailed(5 * 3600 + 6 * 60)).toBe("5小时 6分钟");
    expect(formatUptimeDetailed(42 * 60)).toBe("42分钟");
    expect(formatUptimeDetailed(0)).toBe("—");
    expect(getExpireDaysRemaining("2026-06-14T12:00:00.000Z", Infinity)).toBeNull();
  });
});

describe("getExpireDaysRemaining / formatExpireDays", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-13T12:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function inDays(days: number, extraHours = 0) {
    const ts = Date.now() + days * 86_400_000 + extraHours * 3_600_000;
    return new Date(ts).toISOString();
  }

  it("returns null for missing / unparseable input", () => {
    expect(getExpireDaysRemaining(null)).toBeNull();
    expect(getExpireDaysRemaining("not-a-date")).toBeNull();
    expect(formatExpireDays(null)).toMatchObject({ value: "—", unit: "", tone: "none" });
  });

  it("treats Komari 'no expiry' sentinels as no-expiry, not as 已过期", () => {
    // 防回归:Go 零值时间和数字 0 / -1 这些哨兵值以前会被解析成 1 年 / 2000 / 2001 年,
    // 把永不过期的节点显示成"已过期"
    for (const sentinel of ["0001-01-01T00:00:00Z", "0", "-1", ""]) {
      expect(getExpireDaysRemaining(sentinel)).toBeNull();
      expect(formatExpireDays(sentinel)).toMatchObject({ value: "—", unit: "", tone: "none" });
    }
  });

  it("reads a bare positive number as a unix timestamp (seconds or ms)", () => {
    const secs = Math.floor((Date.now() + 10 * 86_400_000) / 1000);
    expect(getExpireDaysRemaining(String(secs))).toBe(10);
    const ms = Date.now() + 5 * 86_400_000;
    expect(getExpireDaysRemaining(String(ms))).toBe(5);
    // 哨兵值解析为"无时间戳"
    expect(resolveExpireTimestamp("0001-01-01T00:00:00Z")).toBeNull();
    expect(resolveExpireTimestamp(0)).toBeNull();
    expect(resolveExpireTimestamp(-1)).toBeNull();
  });

  it("maps day buckets to tones", () => {
    expect(formatExpireDays(inDays(60))).toMatchObject({ value: "60", unit: "天", tone: "ok" });
    expect(formatExpireDays(inDays(15))).toMatchObject({ value: "15", unit: "天", tone: "warn" });
    expect(formatExpireDays(inDays(3))).toMatchObject({ value: "3", unit: "天", tone: "critical" });
  });

  it("v1.0.5 超 365 天折算年天、无数据容量显示 --", () => {
    expect(formatExpireDays(inDays(800))).toMatchObject({ value: "2年70", unit: "天", tone: "ok" });
    expect(formatExpireDays(inDays(730))).toMatchObject({ value: "2", unit: "年", tone: "ok" });
    expect(formatCapacityPair(0, 0)).toBe("--");
    expect(formatCapacityPair(GB, 2 * GB)).toBe("1 GB / 2 GB");
  });

  it("title 显示到期日期 + 具体剩余天数（v1.0.61）", () => {
    expect(formatExpireDays(inDays(2207)).title).toMatch(/^到期 \d{4}-\d{2}-\d{2} · 剩余 2207 天$/);
    expect(formatExpireDays(inDays(64)).title).toMatch(/· 剩余 64 天$/);
    expect(formatExpireDays(null).title).toBe("无到期日");
    expect(formatExpireDays(inDays(-3)).title).toMatch(/· 已过期 3 天$/);
  });

  it("treats >100y as a long-term purchase", () => {
    expect(formatExpireDays(inDays(40_000))).toMatchObject({ value: "长期", unit: "", tone: "long", title: "" });
  });

  it("handles the today / expired boundary", () => {
    // 未来约 1 小时会向下取整成剩余 0 天
    expect(formatExpireDays(inDays(0, 1))).toMatchObject({ value: "今日", unit: "", tone: "critical" });
    // 已是过去时间
    expect(formatExpireDays(inDays(-2))).toMatchObject({ value: "已过期", unit: "", tone: "critical" });
  });
});

describe("parseTags", () => {
  it("returns [] for empty input", () => {
    expect(parseTags(null)).toEqual([]);
    expect(parseTags("")).toEqual([]);
  });

  it("parses explicit <color> suffixes and lowercases them", () => {
    expect(parseTags("VIP<RED>;Pro<Blue>")).toEqual([
      { label: "VIP", color: "red" },
      { label: "Pro", color: "blue" },
    ]);
  });

  it("infers colors for plain tags by known keywords", () => {
    expect(parseTags("CN2GIA")).toEqual([{ label: "CN2GIA", color: "blue" }]);
    expect(parseTags("4837")).toEqual([{ label: "4837", color: "green" }]);
    expect(parseTags("Random")).toEqual([{ label: "Random", color: "cyan" }]);
  });
});

describe("formatNumber", () => {
  it("drops decimals for integers, keeps two for non-integers (latency/loss only)", () => {
    expect(formatNumber(350)).toBe("350");
    expect(formatNumber(78)).toBe("78");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(100)).toBe("100");
    expect(formatNumber(184.5)).toBe("184.50");
    expect(formatNumber(1.64)).toBe("1.64");
    expect(formatNumber(73.77)).toBe("73.77");
  });

  it("judges integer by the rounded display value", () => {
    expect(formatNumber(350.004)).toBe("350");
    expect(formatNumber(350.006)).toBe("350.01");
    expect(formatNumber(99.996)).toBe("100");
    expect(formatNumber(5)).toBe("5");
    expect(formatNumber(Number.NaN)).toBe("--");
  });
});
