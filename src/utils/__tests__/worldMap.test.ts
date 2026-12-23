import { describe, expect, it } from "vitest";
import { aggregateWorldMapRegions, countryDisplayName } from "@/utils/worldMap";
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

  it("投影落在真实轮廓 viewBox 1000x395 内（纬度 84~-58）", () => {
    const [us] = aggregateWorldMapRegions([{ region: "US", online: true }]);
    expect(us.x).toBeCloseTo((( -98 + 180) / 360) * 1000);
    expect(us.y).toBeCloseTo(((84 - 39) / 142) * 395);
    const [nz] = aggregateWorldMapRegions([{ region: "NZ", online: true }]);
    expect(nz.y).toBeGreaterThan(0);
    expect(nz.y).toBeLessThan(395);
  });

  it("中文国家名 + 有节点国家整块轮廓存在（含港/新小地区）", () => {
    expect(countryDisplayName("US")).toBe("美国");
    expect(countryDisplayName("EU")).toBe("欧洲");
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
});
