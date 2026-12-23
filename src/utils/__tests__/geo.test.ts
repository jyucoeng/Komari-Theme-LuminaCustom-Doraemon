import { describe, expect, it } from "vitest";
import { getCountryCodeFromRegion, getDisplayRegionCode } from "@/utils/geo";

describe("getCountryCodeFromRegion", () => {
  it("decodes flag emoji to an ISO code", () => {
    expect(getCountryCodeFromRegion("🇩🇪")).toBe("DE");
    expect(getCountryCodeFromRegion("🇺🇸 Los Angeles")).toBe("US");
  });

  it("rejects non-ISO flag combos, accepts Kosovo XK (v1.0.30)", () => {
    expect(getCountryCodeFromRegion("🇺🇳")).toBeNull();
    expect(getDisplayRegionCode("🇺🇳")).toBe("UN");
    expect(getCountryCodeFromRegion("🇽🇰")).toBe("XK");
    expect(getCountryCodeFromRegion("XK")).toBe("XK");
  });

  it("v1.0.30 第五轮：英格兰/苏格兰/威尔士细分旗归 GB", () => {
    // 黑旗 + 标签字符序列，无区域指示符，此前归 UN、地图不点亮。
    expect(getCountryCodeFromRegion("\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F} London")).toBe("GB");
    expect(getCountryCodeFromRegion("\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}")).toBe("GB");
    expect(getCountryCodeFromRegion("\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}")).toBe("GB");
  });

  it("resolves English and Chinese region names via aliases", () => {
    expect(getCountryCodeFromRegion("China")).toBe("CN");
    expect(getCountryCodeFromRegion("中国")).toBe("CN");
    expect(getCountryCodeFromRegion("United States")).toBe("US");
    expect(getCountryCodeFromRegion("uk")).toBe("GB");
  });

  it("accepts a whole-string ISO code", () => {
    expect(getCountryCodeFromRegion("JP")).toBe("JP");
    expect(getCountryCodeFromRegion("jp")).toBe("JP");
    expect(getCountryCodeFromRegion("UK")).toBe("GB");
  });

  it("still extracts an embedded ISO code from free text", () => {
    expect(getCountryCodeFromRegion("DE Frankfurt")).toBe("DE");
  });

  it("prefers a real alias over a stray uppercase token (regression)", () => {
    // "hong kong" 要解析成 HK,不能被串里别处一个松散的两字母正则匹配抢先盖掉
    expect(getCountryCodeFromRegion("Hong Kong")).toBe("HK");
  });

  it("returns null for unknown input", () => {
    expect(getCountryCodeFromRegion("")).toBeNull();
    expect(getCountryCodeFromRegion(null)).toBeNull();
    expect(getDisplayRegionCode("totally-unknown-place")).toBe("UN");
  });

  it("rejects stray 2-letter words that are not real ISO codes (regression)", () => {
    expect(getCountryCodeFromRegion("GO Cloud")).toBeNull();
    expect(getDisplayRegionCode("GO Cloud")).toBe("UN");
    expect(getCountryCodeFromRegion("My Server")).toBeNull();
    expect(getCountryCodeFromRegion("server in Frankfurt")).toBeNull();
    expect(getCountryCodeFromRegion("No region selected")).toBeNull();
  });

  it("still resolves a valid embedded code, even after a stray token", () => {
    expect(getCountryCodeFromRegion("SE Stockholm")).toBe("SE");
    expect(getCountryCodeFromRegion("GO HK")).toBe("HK");
  });
});
