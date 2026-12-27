// Doraemon 定制：IPv4/IPv6 双栈标识，样式参考 参考站 节点详情页标签。
// 后端仅在登录态下发真实 ipv4/ipv6，前端只读"有没有"来亮对应标签，不渲染 IP 本身。
// 首页大卡/紧凑卡/迷你卡与详情页共用，样式由 .ip-stack-badge 提供（仅字样）。
export function IpStackBadges({
  ipv4,
  ipv6,
  ipv4Blocked = false,
}: {
  ipv4?: string | null;
  ipv6?: string | null;
  /** Doraemon 定制：IPv4 被墙时原 IPv4 胶囊变红「IPv4 被墙」，位置不变。 */
  ipv4Blocked?: boolean;
}) {
  if (!ipv4 && !ipv6) return null;
  return (
    <>
      {ipv4 ? (
        ipv4Blocked ? (
          <span
            className="ip-stack-badge is-ipv4-blocked"
            title={
              ipv6
                ? "IPv4 三网 100% 丢包，IPv6 正常"
                : "IPv4 三网 100% 丢包"
            }
          >
            IPv4 被墙
          </span>
        ) : (
          <span className="ip-stack-badge">IPv4</span>
        )
      ) : null}
      {ipv6 ? <span className="ip-stack-badge">IPv6</span> : null}
    </>
  );
}
