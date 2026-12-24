import { describe, expect, it } from "vitest";
import { aggregateWorldMapRegions, BEIJING_STAR, countryDisplayName, countryEnglishName, hasWorldMapCoords, nearestWorldMapRegion, starPoints } from "@/utils/worldMap";
import { WORLD_ALL_COUNTRY_PATHS } from "@/components/node/worldAllCountryPaths";
import { WORLD_COUNTRY_PATHS } from "@/components/node/worldCountryPaths";
import { WORLD_LAND_PATH } from "@/components/node/worldLandPath";

describe("worldMap", () => {
  it("按地区聚合，在线点亮、全离线红、未知灰", () => {
    const regions = aggregateWorldMapRegions([
      { region: "🇺🇸 US", online: true },
      { region: "US", online: false },
      { region: "JP", online: false },
      { region: "DE", online: null },
      { region: "", online: true },
    ]);
    expect(regions.map((r) => [r.code, r.state, r.online, r.total])).toEqual([
      ["DE", "unknown", 0, 1],
      ["JP", "offline", 0, 1],
      ["US", "online", 1, 2],
    ]);
  });

  it("v1.0.31 第六轮：离线+未知混排走灰不报全离线，全部离线才红", () => {
    const mixed = aggregateWorldMapRegions([
      { region: "JP", online: false },
      { region: "JP", online: null },
      { region: "DE", online: false },
      { region: "DE", online: false },
    ]);
    expect(mixed.map((r) => [r.code, r.state])).toEqual([
      ["DE", "offline"],
      ["JP", "unknown"],
    ]);
  });

  it("投影落在真实轮廓 viewBox 1000x395 内（纬度 84~-58）", () => {
    const [us] = aggregateWorldMapRegions([{ region: "US", online: true }]);
    expect(us.x).toBeCloseTo((( -98 + 180) / 360) * 1000);
    expect(us.y).toBeCloseTo(((84 - 39) / 142) * 395);
    const [nz] = aggregateWorldMapRegions([{ region: "NZ", online: true }]);
    expect(nz.y).toBeGreaterThan(0);
    expect(nz.y).toBeLessThan(395);
  });

  it("v1.0.3 北京五角星投影位置（116.4°E, 39.9°N，v1.0.47 西移2/北移0.5校准）+ 星形点串", () => {
    expect(BEIJING_STAR.x).toBeCloseTo(((116.4 + 180) / 360) * 1000 - 2);
    expect(BEIJING_STAR.y).toBeCloseTo(((84 - 39.9) / 142) * 395 - 0.5);
    // 在中国境内、JP 点（863,131）以西、CN 中心（792,136）东北。
    expect(BEIJING_STAR.x).toBeGreaterThan(792);
    expect(BEIJING_STAR.x).toBeLessThan(863);
    const pts = starPoints(BEIJING_STAR.x, BEIJING_STAR.y, 9, 3.6).split(" ");
    expect(pts).toHaveLength(10);
    // 一角朝上：首点在中心正上方 9 单位。
    expect(pts[0]).toBe(`${BEIJING_STAR.x.toFixed(2)},${(BEIJING_STAR.y - 9).toFixed(2)}`);
  });

  it("中文国家名 + 有节点国家整块轮廓存在（含港/新小地区）", () => {
    expect(countryDisplayName("US")).toBe("美国");
    expect(countryDisplayName("EU")).toBe("欧洲");
    // v1.0.30 第五轮：港/澳中文短名，弹层不再是「中国香港特别行政区」长串。
    expect(countryDisplayName("HK")).toBe("香港");
    expect(countryDisplayName("MO")).toBe("澳门");
    const [us] = aggregateWorldMapRegions([{ region: "US", online: true }]);
    expect(us.name).toBe("美国");
    for (const code of ["US", "DE", "JP", "HK", "SG", "UA", "PL"]) {
      expect(WORLD_COUNTRY_PATHS[code]?.startsWith("M")).toBe(true);
    }
  });

  it("地图轮廓为 countries-10m 精细版（1 位小数坐标、点数远超 50m 版）", () => {
    // Doraemon 定制：10m 数据 0.3px 简化，陆地轮廓约 2.5 万点；
    // 50m 旧版约 1.3 万点整数坐标，长度断言防止退回粗轮廓。
    expect(WORLD_LAND_PATH.length).toBeGreaterThan(200_000);
    expect(WORLD_LAND_PATH).toMatch(/\d\.\d/);
    expect(WORLD_COUNTRY_PATHS.US.length).toBeGreaterThan(10_000);
  });

  it("v1.0.30 全部国家都有坐标：173 国节点都能点亮且点在 viewBox 内", () => {
    for (const code of Object.keys(WORLD_ALL_COUNTRY_PATHS)) {
      const [region] = aggregateWorldMapRegions([{ region: code, online: true }]);
      expect(region?.code, code).toBe(code);
      expect(region.x, code).toBeGreaterThanOrEqual(0);
      expect(region.x, code).toBeLessThanOrEqual(1000);
      expect(region.y, code).toBeGreaterThanOrEqual(0);
      expect(region.y, code).toBeLessThanOrEqual(395);
    }
    // 此前漏掉的常见 VPS 地区：卢森堡/冰岛/爱沙尼亚/毛里求斯。
    for (const code of ["LU", "IS", "EE", "MU"]) {
      expect(aggregateWorldMapRegions([{ region: code, online: true }])).toHaveLength(1);
    }
    // v1.0.30 追加：ISO 剩余地区（马耳他/巴林等）+ 科索沃也有坐标，点在图内。
    for (const code of ["AQ", "BH", "BV", "CV", "FM", "HM", "IO", "KI", "KM", "LC", "MH", "MT", "NR", "NU", "PN", "TV", "UM", "XK"]) {
      const [region] = aggregateWorldMapRegions([{ region: code, online: true }]);
      expect(region?.code, code).toBe(code);
      expect(region.y, code).toBeGreaterThanOrEqual(0);
      expect(region.y, code).toBeLessThanOrEqual(395);
      expect(hasWorldMapCoords(code)).toBe(true);
    }
    expect(hasWorldMapCoords("UN")).toBe(false);
    expect(hasWorldMapCoords(null)).toBe(false);
  });

  it("v1.0.30 第三轮：日界线/边缘地区圆点钳进图内不被裁", () => {
    for (const code of ["TV", "FJ", "AQ", "TO"]) {
      const [region] = aggregateWorldMapRegions([{ region: code, online: true }]);
      expect(region.x, code).toBeGreaterThanOrEqual(8);
      expect(region.x, code).toBeLessThanOrEqual(992);
      expect(region.y, code).toBeGreaterThanOrEqual(8);
      expect(region.y, code).toBeLessThanOrEqual(387);
    }
  });

  it("v1.0.30 第四轮：港/澳/新只有精细轮廓，未点亮悬停靠补层", () => {
    for (const code of ["HK", "MO", "SG"]) {
      expect(WORLD_ALL_COUNTRY_PATHS[code], code).toBeUndefined();
      expect(WORLD_COUNTRY_PATHS[code]?.startsWith("M"), code).toBe(true);
      expect(countryEnglishName(code).length).toBeGreaterThan(2);
    }
  });

  it("v1.0.32 第八轮：微型地区坐标不完全重合，两颗点不互相整颗盖住", () => {
    for (const [a, b] of [["IT", "VA"], ["AG", "MS"], ["AI", "BL"], ["AI", "MF"], ["MF", "SX"], ["DM", "MQ"], ["VG", "VI"]] as const) {
      const [ra] = aggregateWorldMapRegions([{ region: a, online: true }]);
      const [rb] = aggregateWorldMapRegions([{ region: b, online: true }]);
      expect([ra.x, ra.y], `${a}/${b}`).not.toEqual([rb.x, rb.y]);
    }
  });

  it("v1.0.33 第九轮：近邻点命中按最近圆心，港/澳圆点不互相抢选", () => {
    const regions = aggregateWorldMapRegions([
      { region: "HK", online: true },
      { region: "MO", online: true },
      { region: "DE", online: true },
      { region: "EU", online: true },
    ]);
    const hk = regions.find((r) => r.code === "HK")!;
    const mo = regions.find((r) => r.code === "MO")!;
    const de = regions.find((r) => r.code === "DE")!;
    // 点在香港圆心上必须选香港（澳门命中圈整颗盖着它，顶层判定会抢）。
    expect(nearestWorldMapRegion(regions, hk.x, hk.y, { k: 1, x: 0, y: 0 }, 1, 8.5)?.region.code).toBe("HK");
    expect(nearestWorldMapRegion(regions, mo.x, mo.y, { k: 1, x: 0, y: 0 }, 1, 8.5)?.region.code).toBe("MO");
    expect(nearestWorldMapRegion(regions, de.x, de.y, { k: 1, x: 0, y: 0 }, 1, 8.5)?.region.code).toBe("DE");
    // 放大平移后按屏幕坐标判定；超出命中半径不选。
    const zoom = { k: 2, x: -500, y: -100 };
    expect(nearestWorldMapRegion(regions, zoom.x + zoom.k * hk.x, zoom.y + zoom.k * hk.y, zoom, 1, 8.5)?.region.code).toBe("HK");
    expect(nearestWorldMapRegion(regions, 0, 0, { k: 1, x: 0, y: 0 }, 1, 8.5)).toBeNull();
    // 手机纵向拉伸：圆心 y 按 stretchY 换算。
    expect(nearestWorldMapRegion(regions, hk.x, hk.y * (510 / 395), { k: 1, x: 0, y: 0 }, 510 / 395, 20)?.region.code).toBe("HK");
  });

  it("v1.0.20 英文全名：俄/美/英/中 + 全部悬停国家都有全名", () => {
    expect(countryEnglishName("RU")).toBe("Russia");
    expect(countryEnglishName("US")).toBe("United States");
    expect(countryEnglishName("GB")).toBe("United Kingdom");
    expect(countryEnglishName("CN")).toBe("China");
    expect(countryEnglishName("EU")).toBe("Europe");
    for (const code of Object.keys(WORLD_ALL_COUNTRY_PATHS)) {
      expect(countryEnglishName(code).length).toBeGreaterThan(2);
      expect(countryEnglishName(code)).not.toBe(code);
    }
  });
});
