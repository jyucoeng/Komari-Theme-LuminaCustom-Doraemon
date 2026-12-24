// Doraemon 定制：价格/IP 打码与 CDN IP 过滤。
// 打码开关：主题设置 maskPriceIp 为默认，详情页页面开关写入 localStorage 覆盖，
// 两处同步生效（页面开关优先，未操作过页面开关时跟随设置）。
const MASK_KEY = "doraemon-mask-price-ip";
const MASK_EVENT = "doraemon-mask-change";

// Doraemon 定制：单节点页面打码独立（按 uuid 存），未单独设置时跟随统一默认（设置）。
export function readMaskOverride(uuid?: string): boolean | null {
  try {
    const v = window.localStorage.getItem(uuid ? `${MASK_KEY}:${uuid}` : MASK_KEY);
    return v === null ? null : v === "1";
  } catch { return null; }
}
export function writeMaskOverride(on: boolean, uuid?: string) {
  try { window.localStorage.setItem(uuid ? `${MASK_KEY}:${uuid}` : MASK_KEY, on ? "1" : "0"); } catch { /* 忽略 */ }
  window.dispatchEvent(new Event(MASK_EVENT));
}
export function onMaskChange(cb: () => void) {
  window.addEventListener(MASK_EVENT, cb);
  return () => window.removeEventListener(MASK_EVENT, cb);
}
export function resolveMask(setting: boolean | undefined, uuid?: string): boolean {
  return readMaskOverride(uuid) ?? readMaskOverride() ?? setting === true;
}
// 价格打码：数字全换 *，保留货币符号/周期（如 $*.**/月）；免费不打码。
export function maskPrice(price: string | null, on: boolean): string | null {
  if (!price || !on || price === "免费") return price;
  return price.replace(/\d/g, "*");
}
// IP 打码：IPv4 保留前两段（1.2.*.*）；IPv6 保留前两组和最后一组，
// 中间五组 ****，展开成完整八组形态（2001:db8:****:****:****:****:****:1），
// 一眼看出是完整 IPv6（此前只显前两组+**** 太短，看着怪）。
export function maskIp(ip: string, on: boolean): string {
  if (!on) return ip;
  if (ip.includes(".")) { const p = ip.split("."); return p.length === 4 ? `${p[0]}.${p[1]}.*.*` : "***"; }
  // 展开 :: 压缩到八组再打码；展开不了的异常串整体打码。
  const halves = ip.split("::");
  let groups: string[] | null = null;
  if (halves.length === 1) {
    const p = ip.split(":");
    if (p.length === 8) groups = p;
  } else if (halves.length === 2) {
    const head = halves[0] ? halves[0].split(":") : [];
    const tail = halves[1] ? halves[1].split(":") : [];
    const fill = 8 - head.length - tail.length;
    if (fill >= 1) groups = [...head, ...Array(fill).fill("0"), ...tail];
  }
  if (!groups) return "****";
  return `${groups[0]}:${groups[1]}:****:****:****:****:****:${groups[7]}`;
}
// Doraemon 定制：三大 CDN（Cloudflare/Akamai/Fastly）主要网段，命中视为 CDN/隧道 IP 不显示真实值。
const CDN_V4: Array<[string, number]> = [
  // Cloudflare
  ["173.245.48.0",20],["103.21.244.0",22],["103.22.200.0",22],["103.31.4.0",22],
  ["141.101.64.0",18],["108.162.192.0",18],["190.93.240.0",20],["188.114.96.0",20],
  ["197.234.240.0",22],["198.41.128.0",17],["162.158.0.0",15],["104.16.0.0",13],
  ["104.24.0.0",14],["172.64.0.0",13],["131.0.72.0",22],
  // Fastly
  ["151.101.0.0",16],["199.232.0.0",16],["23.235.32.0",20],["43.249.72.0",22],
  ["103.244.50.0",24],["103.245.222.0",23],["103.245.224.0",24],["103.246.124.0",24],
  ["185.31.16.0",22],["185.31.20.0",22],["185.31.24.0",22],["185.31.28.0",22],
  // Akamai 主要段
  ["23.32.0.0",11],["23.64.0.0",14],["23.192.0.0",11],["104.64.0.0",10],
  ["184.24.0.0",13],["184.50.0.0",15],["95.100.0.0",15],["88.221.0.0",16],
];
const CDN_V6_PREFIXES = ["2606:4700:","2803:f800:","2405:b500:","2405:8100:","2a06:98c0:","2c0f:f248:","2a04:4e40:","2a04:4e41:"];
function v4Num(ip: string): number | null {
  const p = ip.split(".").map(Number);
  return p.length === 4 && p.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
    ? ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0 : null;
}
export function isCdnIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (CDN_V6_PREFIXES.some((pre) => lower.startsWith(pre))) return true;
  const n = v4Num(ip); if (n === null) return false;
  return CDN_V4.some(([base, bits]) => {
    const b = v4Num(base)!; const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) === (b & mask);
  });
}
// 详情 IP 展示值：CDN 段隐藏标注，其余按打码开关。
export function displayIp(ip: string, maskOn: boolean): string {
  return isCdnIp(ip) ? "CDN/隧道（已隐藏）" : maskIp(ip, maskOn);
}
