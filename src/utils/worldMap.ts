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
  CN:[105,35],HK:[114.2,22.3],TW:[121,24],JP:[138,37],KR:[128,37],SG:[103.8,1.4],MY:[102,4],ID:[107,-6],
  TH:[101,15],VN:[108,14],PH:[122,13],IN:[78,21],PK:[70,30],BD:[90,24],LK:[81,8],NP:[84,28],
  AE:[54,24],SA:[45,24],IL:[35,31],EG:[30,27],ZA:[25,-29],NG:[8,10],KE:[38,1],MA:[-6,32],DZ:[2,28],
  AU:[134,-25],NZ:[172,-42],EU:[12,50],MO:[113.5,22.2],MN:[105,47],KZ:[67,48],UZ:[64,41],IR:[53,32],IQ:[44,33],
  // Doraemon 定制 v1.0.30：补全全部国家/地区坐标——此前只有 69 个地区有坐标，
  // 节点落在卢森堡/冰岛/爱沙尼亚等国时地图不点亮、计数也对不上地区胶囊；
  // 现覆盖 worldAllCountryPaths 全部 173 国 + 常见海外领地（近似中心经纬度）。
  AF:[67,34],AL:[20,41],AM:[45,40],AO:[18,-12],AZ:[48,40],BA:[18,44],BF:[-2,12],BI:[30,-3],
  BJ:[2,9],BN:[115,5],BO:[-65,-17],BS:[-78,25],BT:[90,27],BW:[24,-22],BY:[28,53],BZ:[-89,17],
  CD:[23,-3],CF:[21,7],CG:[15,-1],CI:[-5,7],CM:[12,6],CR:[-84,10],CU:[-78,21],CY:[33,35],
  DJ:[43,12],DO:[-71,19],EC:[-78,-2],EE:[25,59],EH:[-13,25],ER:[39,15],ET:[40,9],FJ:[178,-18],
  FK:[-59,-52],GA:[12,-1],GE:[44,42],GH:[-1,8],GL:[-42,72],GM:[-17,13],GN:[-11,10],GQ:[10,2],
  GT:[-90,15],GW:[-15,12],GY:[-59,5],HN:[-86,15],HT:[-73,19],IS:[-18,65],JM:[-77,18],JO:[37,31],KG:[75,42],
  KH:[105,13],KP:[127,40],KW:[47,29],LA:[104,19],LB:[36,34],LR:[-9,6],LS:[28,-30],LT:[24,56],
  LU:[6,50],LV:[25,57],LY:[17,27],MD:[28,47],ME:[19,43],MG:[47,-19],MK:[22,42],ML:[-2,17],
  MM:[96,21],MR:[-12,21],MW:[35,-13],MZ:[35,-18],NA:[17,-22],NC:[165,-21],NE:[9,16],NI:[-85,13],OM:[57,21],
  PA:[-80,9],PG:[147,-6],PR:[-66,18],PS:[35,32],PY:[-58,-23],QA:[51,25],RW:[30,-2],SB:[160,-9],
  SD:[30,13],SI:[15,46],SL:[-12,8],SN:[-14,14],SO:[46,5],SR:[-56,4],SS:[31,7],SV:[-89,14],
  SY:[38,35],SZ:[31,-26],TD:[19,15],TF:[69,-49],TG:[1,9],TJ:[71,39],TL:[126,-9],TM:[60,39],
  TN:[10,34],TT:[-61,10],TZ:[35,-6],UG:[32,1],UY:[-56,-33],VE:[-66,8],VU:[167,-16],YE:[48,15],
  ZM:[28,-14],ZW:[30,-19],
  // v1.0.32 第八轮：微型地区改真实经纬度——此前整度取整让 IT/VA、
  // AG/MS、AI/BL/MF/SX、DM/MQ、VG/VI 坐标完全重合，两地都有节点时
  // 一颗点被另一颗整颗盖住看不见。
  AD:[1.6,42.55],AG:[-61.8,17.05],AI:[-63.05,18.22],AS:[-171,-14],AW:[-70,13],AX:[20,60],BB:[-60,13],BL:[-62.83,17.9],
  BM:[-65,32],BQ:[-68,12],CC:[97,-12],CK:[-160,-21],CW:[-69,12],CX:[106,-11],DM:[-61.37,15.42],FO:[-7,62],
  GD:[-62,12],GF:[-53,4],GG:[-2.59,49.46],GI:[-5,36],GP:[-62,16],GS:[-37,-54],GU:[145,13],IM:[-4.55,54.23],
  JE:[-2.13,49.21],KN:[-63,17],KY:[-81,19],LI:[9.55,47.16],MC:[7.42,43.74],MF:[-63.05,18.07],MP:[146,15],MQ:[-61.02,14.64],
  MS:[-62.2,16.75],MU:[57,-20],MV:[73,3],NF:[168,-29],PF:[-149,-18],PM:[-56,47],PW:[135,7],RE:[56,-21],
  SC:[55,-5],SH:[-6,-16],SJ:[16,78],SM:[12.47,43.94],ST:[7,0],SX:[-63.05,18.02],TC:[-71,22],TK:[-172,-9],
  TO:[-175,-21],VA:[12.45,41.9],VC:[-61,13],VG:[-64.64,18.42],VI:[-64.93,18.34],WF:[-178,-14],WS:[-172,-14],YT:[45,-13],
  // Doraemon 定制 v1.0.30 追加：补齐 ISO 剩余地区（马耳他/巴林是常见 VPS
  // 地区，此前无坐标不点亮）+ 科索沃 XK；南极 AQ 轮廓在纬度 -58 处裁切，
  // 点放在地图下缘可见处。
  AQ:[-58,-57.5],BH:[50.6,26.2],BV:[3.4,-54.4],CV:[-24,16],FM:[152,7],HM:[73,-53],
  IO:[72,-6],KI:[173,1],KM:[44,-12],LC:[-61,14],MH:[171,7],MT:[14.4,35.9],NR:[167,0],
  NU:[-170,-19],PN:[-130,-25],TV:[179,-8],UM:[-166,19],XK:[21,42.6],
};

// Doraemon 定制 v1.0.30 追加：地区代码在地图上是否有坐标点（无坐标的
// 节点归地区胶囊的 UN 桶，地图标题 regions 计数要把这一桶算进去才对得上）。
export function hasWorldMapCoords(code: string | null | undefined): boolean {
  return !!code && code in COORDS;
}

// Doraemon 定制：地区代码转中文名（Intl 内置，无需维护国家名表）；
// EU 等非国家代码或环境不支持时回退代码本身。
let regionNames: Intl.DisplayNames | null | undefined;
export function countryDisplayName(code: string): string {
  if (code === "EU") return "欧洲";
  // v1.0.30 第五轮：Intl 中文名是「中国香港特别行政区/中国澳门特别
  // 行政区」，地图弹层/手机标题行太长易换行，缩成常用短名。
  if (code === "HK") return "香港";
  if (code === "MO") return "澳门";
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
// v1.0.47 校准：中心投影本就在北京陆地，但星外径 5.5 单位的东侧
// 星角伸进渤海、观感像落海（Voitenko 截图质疑）；中心西移 2 单位、
// 北移 0.5 单位，整颗星落在华北平原陆地上，仍在北京位置。
export const BEIJING_STAR = {
  x: ((116.4 + 180) / 360) * 1000 - 2,
  y: ((84 - 39.9) / 142) * 395 - 0.5,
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

// v1.0.33 第九轮：近邻地区点命中按最近圆心判定——港/澳圆心只差约
// 2 个 viewBox 单位、欧盟/德国约 6 单位，命中圈（桌面 r8.5/手机 r20）
// 互相整颗覆盖，SVG 顶层元素（节点少的在上）会把大地区圆点的点击/
// 悬停整颗抢走，点香港圆心选中的却是澳门。调用方把光标换算到缩放后
// 的 viewBox 屏幕坐标（sx/sy），这里按圆心屏幕距离取最近且在命中
// 半径内的地区。
export function nearestWorldMapRegion(
  regions: WorldMapRegion[],
  sx: number,
  sy: number,
  zoom: { k: number; x: number; y: number },
  stretchY: number,
  maxDistance: number,
): { region: WorldMapRegion; distance: number } | null {
  let best: { region: WorldMapRegion; distance: number } | null = null;
  for (const region of regions) {
    const distance = Math.hypot(sx - (zoom.x + zoom.k * region.x), sy - (zoom.y + zoom.k * region.y * stretchY));
    if (distance <= maxDistance && (!best || distance < best.distance)) best = { region, distance };
  }
  return best;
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
      // Doraemon 定制 v1.0.30 第三轮：靠近日界线/地图边缘的地区（图瓦卢
      // 179°E、南极等）投影点贴边，圆点会被 SVG 边缘裁掉大半；显示坐标
      // 钳进图内 8 单位（圆点半径 6+描边），位置仍贴近真实经纬度。
      entry = { code, name: countryDisplayName(code), x: Math.min(992, Math.max(8, ((lon + 180) / 360) * 1000)), y: Math.min(387, Math.max(8, ((84 - lat) / 142) * 395)), total: 0, online: 0, offline: 0, state: "unknown" };
      byCode.set(code, entry);
    }
    entry.total += 1;
    if (node.online === true) entry.online += 1;
    else if (node.online === false) entry.offline += 1;
  }
  for (const entry of byCode.values()) {
    // v1.0.31 第六轮：离线+未知混排不能报全离线（红）——未知节点可能
    // 还在线；只有全部确认离线才红，有未知且无在线走灰。
    entry.state = entry.online > 0 ? "online" : entry.offline === entry.total ? "offline" : "unknown";
  }
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));
}
