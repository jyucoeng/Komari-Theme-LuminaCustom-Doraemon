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

  it("v1.0.31 第六轮：国家+城市串子串命中，地图不再归 UN", () => {
    expect(getCountryCodeFromRegion("日本东京")).toBe("JP");
    expect(getCountryCodeFromRegion("美国洛杉矶")).toBe("US");
    expect(getCountryCodeFromRegion("乌克兰基辅")).toBe("UA");
    expect(getCountryCodeFromRegion("新西兰")).toBe("NZ");
    expect(getCountryCodeFromRegion("Japan Tokyo")).toBe("JP");
    expect(getCountryCodeFromRegion("Germany Frankfurt")).toBe("DE");
    expect(getCountryCodeFromRegion("Ukraine")).toBe("UA");
    expect(getCountryCodeFromRegion("New Zealand")).toBe("NZ");
    // 最长优先 + 港/澳/台优先于中国；内蒙古不误判蒙古国。
    expect(getCountryCodeFromRegion("印度尼西亚雅加达")).toBe("ID");
    expect(getCountryCodeFromRegion("中国香港")).toBe("HK");
    expect(getCountryCodeFromRegion("中国台湾")).toBe("TW");
    expect(getCountryCodeFromRegion("内蒙古")).toBe("CN");
    expect(getCountryCodeFromRegion("North Korea")).toBe("KP");
    expect(getCountryCodeFromRegion("South Korea")).toBe("KR");
    // 词边界防误判：Indiana 不是印度，Japanese 不是日本。
    expect(getCountryCodeFromRegion("Indiana")).toBeNull();
    expect(getCountryCodeFromRegion("Japanese")).toBeNull();
  });

  it("v1.0.31 第六轮：小写代码带编号/方位后缀可认，普通小写词不误判", () => {
    expect(getCountryCodeFromRegion("sg-1")).toBe("SG");
    expect(getCountryCodeFromRegion("us-west")).toBe("US");
    expect(getCountryCodeFromRegion("jp_tokyo-2")).toBeNull(); // 代码后跟城市名不猜
    expect(getCountryCodeFromRegion("my-server")).toBeNull();
    expect(getCountryCodeFromRegion("in frankfurt")).toBeNull();
  });

  it("v1.0.32 第七轮：alpha-3 与代码带编号可认，普通词不误判", () => {
    expect(getCountryCodeFromRegion("JPN")).toBe("JP");
    expect(getCountryCodeFromRegion("HKG")).toBe("HK");
    expect(getCountryCodeFromRegion("DEU Frankfurt")).toBe("DE");
    expect(getCountryCodeFromRegion("jpn")).toBe("JP");
    expect(getCountryCodeFromRegion("sgp-1")).toBe("SG");
    expect(getCountryCodeFromRegion("SG1")).toBe("SG");
    expect(getCountryCodeFromRegion("hk01")).toBe("HK");
    expect(getCountryCodeFromRegion("node-us2")).toBe("US");
    expect(getCountryCodeFromRegion("CN2")).toBe("CN");
    // 普通英文词/串不被 alpha-3 与编号式误判。
    expect(getCountryCodeFromRegion("server in Frankfurt")).toBeNull();
    expect(getCountryCodeFromRegion("totally-unknown-place")).toBeNull();
    expect(getCountryCodeFromRegion("ipv6")).toBeNull();
  });

  it("v1.0.32 第八轮：无效旗帜不短路、alpha-3 带编号可认", () => {
    // 无效旗帜后面的国家名照常解析，多旗帜取第一个有效的。
    expect(getCountryCodeFromRegion("🇺🇳 日本")).toBe("JP");
    expect(getCountryCodeFromRegion("🇺🇳🇯🇵")).toBe("JP");
    expect(getCountryCodeFromRegion("🇺🇳")).toBeNull();
    // alpha-3 直接带编号（机房命名）。
    expect(getCountryCodeFromRegion("SGP1")).toBe("SG");
    expect(getCountryCodeFromRegion("sgp01")).toBe("SG");
    expect(getCountryCodeFromRegion("node-jpn2")).toBe("JP");
    expect(getCountryCodeFromRegion("server1")).toBeNull();
  });

  it("v1.0.33 第九轮：云厂商区域代码可认，城市名单独仍不猜", () => {
    // AWS / GCP / Oracle / Azure 常见区域代码，此前全归 UN 地图不点亮。
    expect(getCountryCodeFromRegion("ap-northeast-1")).toBe("JP");
    expect(getCountryCodeFromRegion("ap-southeast-2")).toBe("AU");
    expect(getCountryCodeFromRegion("eu-west-1")).toBe("IE"); // 不是 EU
    expect(getCountryCodeFromRegion("eu-central-1")).toBe("DE");
    expect(getCountryCodeFromRegion("asia-northeast1")).toBe("JP");
    expect(getCountryCodeFromRegion("europe-west3")).toBe("DE");
    expect(getCountryCodeFromRegion("europe-west1")).toBe("BE");
    expect(getCountryCodeFromRegion("eu-frankfurt-1")).toBe("DE");
    expect(getCountryCodeFromRegion("uk-london-1")).toBe("GB");
    expect(getCountryCodeFromRegion("japaneast")).toBe("JP");
    expect(getCountryCodeFromRegion("westeurope")).toBe("NL"); // 不是 EU
    expect(getCountryCodeFromRegion("West Europe")).toBe("EU"); // 分写是通用短语不猜荷兰
    expect(getCountryCodeFromRegion("AWS ap-northeast-1 Tokyo")).toBe("JP");
    // 城市名单独出现仍不猜，与此前约定一致。
    expect(getCountryCodeFromRegion("server in Frankfurt")).toBeNull();
    expect(getCountryCodeFromRegion("jp_tokyo-2")).toBeNull();
  });
});
