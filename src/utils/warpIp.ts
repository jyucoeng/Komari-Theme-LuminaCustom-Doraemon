// Doraemon 定制：识别 Cloudflare WARP 出口 IPv4。
//
// 纯 IPv6 节点套 WARP 后，agent 报上来的 ipv4 是 WARP 出口地址，不是
// 节点自身的 IPv4，显示出来会误导（胶囊亮 IPv4、详情页列一个假地址）。
// 命中出口段就当节点没有 IPv4。
//
// 段取舍（2026-12-27 查证，保守原则：宁可漏认不可误杀真实 VPS IP）：
// - 只纳入 104.28.0.0/16：多方记录为 Cloudflare 消费级 WARP（1.1.1.1
//   app）出口池，且不在 Cloudflare 公布的 CDN edge 段内（公布段
//   104.16.0.0/13 + 104.24.0.0/14 止于 104.27）。该 /16 内也混有
//   iCloud Private Relay 出口，但对本主题而言同样是「不是节点自身 IP」，
//   隐藏无误。真实 VPS 不可能拿到这个段的地址。
// - 不纳入 162.159.192.0/24 等 162.159.x 段：那是 WARP 客户端连接
//   Cloudflare 的入口地址（官方 firewall 文档），不是出口，节点报上来的
//   ipv4 不会是它；纳入只会增加误杀面。
// - 不纳入 8.34.146.0/24、8.35.195.0/24 等传闻段：查不到可靠的
//   WARP 出口依据。
// - 不纳入 104.16.0.0/12 等 Cloudflare CDN 大段：避免误杀。
// Cloudflare 官方不公布 WARP 出口段，以上为社区/第三方测量记录；
// 若日后 WARP 换段，漏认的表现只是恢复显示，不会误伤。

const WARP_IPV4_PREFIXES: ReadonlyArray<readonly [number, number]> = [
  // 104.28.0.0/16
  [104, 28],
];

export function isWarpIpv4(ip: string | null | undefined): boolean {
  if (!ip) return false;
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return false;
  const octets: number[] = [];
  for (const part of parts) {
    // 只接受纯十进制段，拒绝空段、符号、十六进制等畸形输入。
    if (!/^\d{1,3}$/.test(part)) return false;
    const value = Number(part);
    if (value > 255) return false;
    octets.push(value);
  }
  return WARP_IPV4_PREFIXES.some(
    ([first, second]) => octets[0] === first && octets[1] === second,
  );
}

/** 节点自身 IPv4：WARP 出口地址视为空（节点没有自己的 IPv4）。 */
export function ownIpv4(ip: string | null | undefined): string {
  if (!ip) return "";
  return isWarpIpv4(ip) ? "" : ip;
}
