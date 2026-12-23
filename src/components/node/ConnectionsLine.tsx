import { Network } from "@/components/ui/icons";

// Doraemon 定制：TCP/UDP 连接行四视图（大卡/小视图/mini/列表）共用同一组件，
// 统一放在延迟区上方，受同一主题设置「显示 TCP/UDP 连接行」
// （showConnections）控制显隐，关闭只隐藏这一行，延迟/丢包保留。
export function ConnectionsLine({ tcp, udp }: { tcp: number; udp: number }) {
  return (
    <div className="server-connections-line">
      <Network size={12} strokeWidth={2} />
      <span>TCP 连接 {tcp.toLocaleString()}</span>
      <span>UDP 连接 {udp.toLocaleString()}</span>
    </div>
  );
}
