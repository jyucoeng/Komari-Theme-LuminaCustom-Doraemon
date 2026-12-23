// Doraemon 定制：世界地图点亮（自写实现）。按节点地区代码聚合，
// 有在线节点=国家整块绿色高亮+橙金点，全部离线=红，未知状态=灰。
import { getCountryCodeFromRegion } from "@/utils/geo";

export interface WorldMapRegion {
  code: string;
  // Doraemon 定制：中文国家/地区名，地图悬停提示用。
  name: string;
  x: number;
  y: number;
  total: number;
  online: number;
  offline: number;
  state: "online" | "offline" | "unknown";
}

// 经纬度（近似国家中心），投影为等距圆柱 x/y（viewBox 1000x395，
// 纬度 84~-58，与 worldLandPath.ts 的真实轮廓同一投影）。
const COORDS: Record<string, [number, number]> = {
  US:[-98,39],CA:[-106,56],MX:[-102,23],BR:[-52,-10],AR:[-64,-35],CL:[-71,-33],PE:[-75,-9],CO:[-74,4],
  GB:[-2,54],IE:[-8,53],FR:[2,47],DE:[10,51],NL:[5,52],BE:[4,50],ES:[-4,40],PT:[-8,39],IT:[12,42],
  CH:[8,47],AT:[14,47],PL:[19,52],CZ:[15,49],SE:[15,62],NO:[8,61],DK:[10,56],FI:[25,62],UA:[32,49],
  RU:[90,60],TR:[35,39],GR:[22,39],RO:[25,46],HU:[19,47],BG:[25,43],HR:[16,45],RS:[21,44],SK:[19,48],
  CN:[105,35],HK:[114,22],TW:[121,24],JP:[138,37],KR:[128,37],SG:[104,1],MY:[102,4],ID:[107,-6],
  TH:[101,15],VN:[108,14],PH:[122,13],IN:[78,21],PK:[70,30],BD:[90,24],LK:[81,8],NP:[84,28],
  AE:[54,24],SA:[45,24],IL:[35,31],EG:[30,27],ZA:[25,-29],NG:[8,10],KE:[38,1],MA:[-6,32],DZ:[2,28],
  AU:[134,-25],NZ:[172,-42],EU:[12,50],MO:[114,22],MN:[105,47],KZ:[67,48],UZ:[64,41],IR:[53,32],IQ:[44,33],
};

// Doraemon 定制：地区代码转中文名（Intl 内置，无需维护国家名表）；
// EU 等非国家代码或环境不支持时回退代码本身。
let regionNames: Intl.DisplayNames | null | undefined;
export function countryDisplayName(code: string): string {
  if (code === "EU") return "欧洲";
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

// Doraemon 定制 v1.0.20：国家英文全名（地图弹层「俄罗斯 Russia, RU」
// 格式，英文全名与代码逗号隔开）。Intl 英文名为准，个别过长/带连字符
// 的（刚果金等）用常用全名覆盖，表外回退代码本身。
const ENGLISH_NAME_OVERRIDES: Record<string, string> = {
  BA: "Bosnia and Herzegovina", BN: "Brunei", BO: "Bolivia", CD: "Democratic Republic of the Congo",
  CG: "Republic of the Congo", CI: "Côte d'Ivoire", EU: "Europe", HK: "Hong Kong", IR: "Iran",
  KP: "North Korea", KR: "South Korea", LA: "Laos", MD: "Moldova", MM: "Myanmar", MO: "Macao",
  PS: "Palestine", RU: "Russia", SG: "Singapore", SY: "Syria", TT: "Trinidad and Tobago",
  TW: "Taiwan", TZ: "Tanzania", VE: "Venezuela",
};
let englishNames: Intl.DisplayNames | null | undefined;
export function countryEnglishName(code: string): string {
  const override = ENGLISH_NAME_OVERRIDES[code];
  if (override) return override;
  if (englishNames === undefined) {
    try { englishNames = new Intl.DisplayNames(["en"], { type: "region" }); } catch { englishNames = null; }
  }
  try { return englishNames?.of(code) ?? code; } catch { return code; }
}

// Doraemon 定制 v1.0.3：中国北京五角星标记（116.4°E, 39.9°N），
// 与节点点同一等距圆柱投影换算 viewBox 坐标。
export const BEIJING_STAR = {
  x: ((116.4 + 180) / 360) * 1000,
  y: ((84 - 39.9) / 142) * 395,
};

// 五角星 polygon 点串（外半径 R、内半径 r，一角朝上）。
export function starPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(" ");
}

export function aggregateWorldMapRegions(
  nodes: Array<{ region: string; online: boolean | null }>,
): WorldMapRegion[] {
  const byCode = new Map<string, WorldMapRegion>();
  for (const node of nodes) {
    const code = getCountryCodeFromRegion(node.region);
    if (!code || !COORDS[code]) continue;
    const [lon, lat] = COORDS[code];
    let entry = byCode.get(code);
    if (!entry) {
      entry = { code, name: countryDisplayName(code), x: ((lon + 180) / 360) * 1000, y: ((84 - lat) / 142) * 395, total: 0, online: 0, offline: 0, state: "unknown" };
      byCode.set(code, entry);
    }
    entry.total += 1;
    if (node.online === true) entry.online += 1;
    else if (node.online === false) entry.offline += 1;
  }
  for (const entry of byCode.values()) {
    entry.state = entry.online > 0 ? "online" : entry.offline > 0 ? "offline" : "unknown";
  }
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));
}
