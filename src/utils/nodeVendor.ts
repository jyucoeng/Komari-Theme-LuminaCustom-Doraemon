// Doraemon 定制：详情页「厂商」一行（国家 · 运营商，如 Morocco · Oracle Cloud）。
//
// Komari 节点信息里没有厂商字段，参考站的做法是拿节点 IP 查归属地接口，
// 用「国家 · ASN 组织」拼出来。后端只在登录态下发真实 ipv4/ipv6，
// 访客拿不到 IP 就查不了 —— 此时整行隐藏，不显示占位。
// 注意：查询会把节点 IP 发给下面几家免费归属地接口（它们本来就要看到 IP
// 才能回答），与访客信息条同一套接口、同一取舍。

export interface NodeVendor {
  country: string;
  org: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const trimmed = text(value);
    if (trimmed) return trimmed;
  }
  return "";
}

/** ipapi.co 的 org 带 "AS31898 " 前缀，去掉只留组织名。 */
export function cleanOrg(org: string): string {
  return org.replace(/^AS\d+\s+/i, "").trim();
}

function build(country: unknown, org: unknown): NodeVendor | null {
  const vendor = { country: text(country), org: cleanOrg(text(org)) };
  return vendor.country || vendor.org ? vendor : null;
}

/** 拼展示文案：两边都有用「 · 」连接，只有一边就只显示一边，都没有返回空串（隐藏整行）。 */
export function formatNodeVendor(vendor: NodeVendor | null | undefined): string {
  if (!vendor) return "";
  return [vendor.country, vendor.org].filter(Boolean).join(" · ");
}

/** 只查公网 IP：私网/回环/链路本地查归属地只会得到错误结果，直接隐藏。 */
export function isPublicIp(ip: string): boolean {
  const value = ip.trim().toLowerCase();
  if (!value || /\s/.test(value)) return false;
  if (value.includes(":")) {
    // IPv6：排除回环、链路本地、唯一本地
    return value !== "::1" && !value.startsWith("fe8") && !value.startsWith("fe9")
      && !value.startsWith("fea") && !value.startsWith("feb")
      && !value.startsWith("fc") && !value.startsWith("fd");
  }
  const parts = value.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return false;
  const [a, b] = parts.map(Number);
  if (a === 10 || a === 127 || a === 0) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 169 && b === 254) return false;
  return true;
}

interface VendorProvider {
  url: (ip: string) => string;
  normalize: (payload: unknown) => NodeVendor | null;
}

/** 依次回退的免费接口，与访客信息条同一套。 */
export const NODE_VENDOR_PROVIDERS: VendorProvider[] = [
  {
    url: (ip) => `https://api.ip.sb/geoip/${encodeURIComponent(ip)}`,
    normalize: (payload) => {
      const data = payload as Record<string, unknown> | null;
      if (!data) return null;
      return build(data.country, firstText(data.organization, data.isp, data.asn_organization));
    },
  },
  {
    url: (ip) => `https://ipwho.is/${encodeURIComponent(ip)}`,
    normalize: (payload) => {
      const data = payload as Record<string, unknown> | null;
      if (!data || data.success === false) return null;
      const connection = (data.connection ?? {}) as Record<string, unknown>;
      return build(data.country, firstText(connection.org, connection.isp, connection.domain));
    },
  },
  {
    url: (ip) => `https://ipapi.co/${encodeURIComponent(ip)}/json/`,
    normalize: (payload) => {
      const data = payload as Record<string, unknown> | null;
      if (!data || data.error === true) return null;
      return build(data.country_name, data.org);
    },
  },
];

// 同一 IP 只查一次，详情页来回切换节点不重复请求。
// Doraemon 定制 v1.0.7：厂商行消失修复——原串行依次请求且无超时，
// 第一家在国内连不上/挂起时后面两家永远等不到，整行一直不显示；
// 失败结果还被缓存，刷新前再也不重试。改三家并行竞速、单家 4 秒超时，
// 谁先成功用谁；全部失败返回 null 且不缓存，下次进详情可重试。
const cache = new Map<string, Promise<NodeVendor | null>>();

async function fetchProvider(provider: VendorProvider, ip: string): Promise<NodeVendor> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(provider.url(ip), { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const vendor = provider.normalize(await response.json());
    if (!vendor) throw new Error("empty vendor");
    return vendor;
  } finally {
    clearTimeout(timer);
  }
}

export function fetchNodeVendor(ip: string): Promise<NodeVendor | null> {
  const key = ip.trim();
  if (!isPublicIp(key)) return Promise.resolve(null);
  let pending = cache.get(key);
  if (!pending) {
    pending = Promise.any(NODE_VENDOR_PROVIDERS.map((provider) => fetchProvider(provider, key)))
      .catch(() => null)
      .then((vendor) => {
        if (!vendor) cache.delete(key);
        return vendor;
      });
    cache.set(key, pending);
  }
  return pending;
}
