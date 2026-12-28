import { describe, expect, it } from "vitest";
import { expireHeatColor } from "../expireStatus";

function hue(color: string) {
  const m = color.match(/hsl\(([\d.]+)/);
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
});
