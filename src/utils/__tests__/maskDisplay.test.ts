import { describe, expect, it } from "vitest";
import { displayIp, isCdnIp, maskIp, maskPrice } from "@/utils/maskDisplay";
// Doraemon 定制：打码与 CDN 过滤回归。
describe("maskDisplay", () => {
  it("masks price digits and IPs", () => {
    expect(maskPrice("$0.50/月", true)).toBe("$*.**/月");
    expect(maskPrice("免费", true)).toBe("免费");
    expect(maskPrice("$1/月", false)).toBe("$1/月");
    expect(maskIp("1.2.3.4", true)).toBe("1.2.*.*");
    // IPv6 保留首尾完整八组形态，含 :: 压缩展开
    expect(maskIp("2001:db8:1:2:3:4:5:6", true)).toBe("2001:db8:****:****:****:****:****:6");
    expect(maskIp("2001:db8::1", true)).toBe("2001:db8:****:****:****:****:****:1");
    expect(maskIp("fe80::abcd", true)).toBe("fe80:0:****:****:****:****:****:abcd");
    expect(maskIp("::1", true)).toBe("0:0:****:****:****:****:****:1");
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
