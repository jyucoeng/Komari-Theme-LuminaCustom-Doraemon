import { describe, expect, it } from "vitest";
import {
  cleanOrg,
  formatNodeVendor,
  isPublicIp,
  NODE_VENDOR_PROVIDERS,
} from "@/utils/nodeVendor";

describe("nodeVendor（详情页厂商行）", () => {
  it("拼「国家 · 运营商」，缺一边只显示一边，都没有为空（隐藏）", () => {
    expect(formatNodeVendor({ country: "Morocco", org: "Oracle Cloud" })).toBe("Morocco · Oracle Cloud");
    expect(formatNodeVendor({ country: "Morocco", org: "" })).toBe("Morocco");
    expect(formatNodeVendor({ country: "", org: "Oracle Cloud" })).toBe("Oracle Cloud");
    expect(formatNodeVendor(null)).toBe("");
  });

  it("org 去掉 AS 前缀", () => {
    expect(cleanOrg("AS31898 Oracle Cloud")).toBe("Oracle Cloud");
    expect(cleanOrg("Oracle Cloud")).toBe("Oracle Cloud");
  });

  it("只查公网 IP，私网/回环/非法不查", () => {
    expect(isPublicIp("203.0.113.11")).toBe(true);
    expect(isPublicIp("2606:4700:4700::1111")).toBe(true);
    expect(isPublicIp("192.168.1.1")).toBe(false);
    expect(isPublicIp("10.0.0.1")).toBe(false);
    expect(isPublicIp("172.16.0.1")).toBe(false);
    expect(isPublicIp("127.0.0.1")).toBe(false);
    expect(isPublicIp("::1")).toBe(false);
    expect(isPublicIp("")).toBe(false);
    expect(isPublicIp("not-an-ip")).toBe(false);
  });

  it("三家接口都能解析出国家与运营商，错误形状返回 null", () => {
    const [ipsb, ipwho, ipapi] = NODE_VENDOR_PROVIDERS;
    expect(ipsb.normalize({ country: "Morocco", organization: "Oracle Cloud" }))
      .toEqual({ country: "Morocco", org: "Oracle Cloud" });
    expect(ipwho.normalize({ success: true, country: "Morocco", connection: { org: "Oracle Cloud" } }))
      .toEqual({ country: "Morocco", org: "Oracle Cloud" });
    expect(ipwho.normalize({ success: false })).toBeNull();
    expect(ipapi.normalize({ country_name: "Morocco", org: "AS31898 Oracle Cloud" }))
      .toEqual({ country: "Morocco", org: "Oracle Cloud" });
    expect(ipapi.normalize({ error: true })).toBeNull();
    expect(ipsb.normalize(null)).toBeNull();
    expect(ipsb.normalize({})).toBeNull();
  });
});
