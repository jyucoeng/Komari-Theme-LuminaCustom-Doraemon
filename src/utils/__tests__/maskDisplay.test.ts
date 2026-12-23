import { describe, expect, it } from "vitest";
import { displayIp, isCdnIp, maskIp, maskPrice } from "@/utils/maskDisplay";
// Doraemon 定制：打码与 CDN 过滤回归。
describe("maskDisplay", () => {
  it("masks price digits and IPs", () => {
    expect(maskPrice("$0.50/月", true)).toBe("$*.**/月");
    expect(maskPrice("免费", true)).toBe("免费");
    expect(maskPrice("$1/月", false)).toBe("$1/月");
    expect(maskIp("1.2.3.4", true)).toBe("1.2.*.*");
    expect(maskIp("2603:c021:1:2::1", true)).toBe("2603:c021:****");
  });
  it("hides CDN IPs (Cloudflare/Akamai/Fastly)", () => {
    expect(isCdnIp("104.16.1.1")).toBe(true);
    expect(isCdnIp("151.101.1.1")).toBe(true);
    expect(isCdnIp("23.32.1.1")).toBe(true);
    expect(isCdnIp("2606:4700::1")).toBe(true);
    expect(isCdnIp("8.8.8.8")).toBe(false);
    expect(displayIp("104.16.1.1", false)).toContain("CDN");
    expect(displayIp("8.8.8.8", false)).toBe("8.8.8.8");
  });
});
