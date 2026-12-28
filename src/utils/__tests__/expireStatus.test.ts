import { describe, expect, it } from "vitest";
import { expireHeatColor } from "../expireStatus";

function hue(color: string) {
  const m = color.match(/hsl\(([\d.]+)/);
  return m ? Number(m[1]) : null;
}

function lightness(color: string) {
  const m = color.match(/hsl\([\d.]+ [\d.]+% ([\d.]+)%\)/);
  return m ? Number(m[1]) : null;
}

describe("expireHeatColor", () => {
  it("1-3 天玫红色档（色相 340-360），4 天起非玫红", () => {
    for (const days of [1, 2, 3]) {
      const h = hue(expireHeatColor(days));
      expect(h).not.toBeNull();
      expect(h!).toBeGreaterThanOrEqual(340);
      expect(h!).toBeLessThanOrEqual(360);
    }
    const h4 = hue(expireHeatColor(4));
    expect(h4!).toBeLessThan(40);
    expect(h4!).toBeGreaterThanOrEqual(0);
  });

  it("已到期大红、>180 天绿不变", () => {
    expect(hue(expireHeatColor(0))).toBe(6);
    expect(hue(expireHeatColor(-5))).toBe(6);
    expect(hue(expireHeatColor(365))).toBeGreaterThan(100);
    expect(expireHeatColor(365)).not.toContain("--expire-deep-green");
    expect(expireHeatColor(366)).toContain("--expire-deep-green");
    expect(expireHeatColor(40000)).toContain("--expire-deep-green");
  });

  it("整体加深：各档明度统一降低（v1.0.69）", () => {
    expect(lightness(expireHeatColor(0))).toBe(45); // 大红 53→45
    expect(lightness(expireHeatColor(1))).toBe(48); // 玫红 56→48
    expect(lightness(expireHeatColor(3))).toBe(54); // 玫红 62→54
    expect(lightness(expireHeatColor(7))).toBe(44); // 红橙 52→44
    expect(lightness(expireHeatColor(30))).toBe(44); // 橙黄 52→44
    expect(lightness(expireHeatColor(365))).toBe(42); // 绿 48→42
  });

  it("31-180 天加深：中段明度压低，两端与 30/181 天衔接不跳", () => {
    // 中段明显加深（原 64 天约 51、105 天约 50）
    expect(lightness(expireHeatColor(64))!).toBeLessThan(45);
    expect(lightness(expireHeatColor(105))!).toBeLessThan(41);
    // 不压太暗，深色背景仍清楚
    expect(lightness(expireHeatColor(105))!).toBeGreaterThanOrEqual(35);
    // 两端衔接：31 天接近 30 天明度，180 与 181 天同色
    expect(Math.abs(lightness(expireHeatColor(31))! - lightness(expireHeatColor(30))!)).toBeLessThan(2);
    expect(expireHeatColor(180)).toBe(expireHeatColor(181));
    // 色相渐变不变：64 天仍黄绿、180 天绿
    expect(hue(expireHeatColor(64))!).toBeGreaterThan(60);
    expect(hue(expireHeatColor(64))!).toBeLessThan(85);
    expect(hue(expireHeatColor(180))).toBe(144);
  });
});
