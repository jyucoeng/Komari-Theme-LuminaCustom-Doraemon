import type { PingOverviewItem } from "@/types/komari";
import { classifyPingCarrier, isPingIpv6Task } from "@/utils/pingTasks";
import { resolvePingSampleCounts } from "@/utils/pingMetrics";

// Doraemon 定制：IPv4 被墙识别。纯靠首页已加载的 ping overview 候选
// （近 1 小时、每节点最多 9 条：ICMP/TCP/TCPv6 三网）判定，不新增请求。
//
// 判定口径（宁可漏报不可误报）：
// - 节点在线，且有真实 IPv4（WARP 出口已在数据入口置空，不会走到这里）；
// - IPv4 类三网任务（任务名/目标能识别运营商、且不含 v6）里，有数据的
//   至少 3 条、其中至少一条是 TCP（只 ICMP 全丢可能只是禁 ping，不算被墙）、
//   总采样数 ≥30（overview 是 1 小时窗口，30s 间隔单任务约 120 个，
//   30 是防刚绑定/数据刚恢复时样本太少误判的下限），且全部 0 有效样本；
// - 有 IPv6 时，IPv6 类三网任务（名含 v6）至少一条有 ≥3 个有效样本且
//   丢包 <100%，证明机器本身和 v6 路是通的，问题只在 IPv4；
//   只有 IPv4、没有 IPv6 的节点不要求对照（在线+IPv4 全丢即标，文案统一
//   「IPv4 被墙」）。
// 数据不足（没绑 v6 任务、样本太少、离线）一律不判定、不显示。

const MIN_IPV4_TASKS_WITH_DATA = 3;
const MIN_IPV4_TOTAL_SAMPLES = 30;
const MIN_IPV6_VALID_SAMPLES = 3;

type PingItemLike = Pick<
  PingOverviewItem,
  "taskName" | "taskTarget" | "taskType" | "samples" | "loss"
>;

function isIpv6Task(item: PingItemLike): boolean {
  return isPingIpv6Task(item.taskName, item.taskTarget);
}

function sampleCounts(item: PingItemLike): { total: number; valid: number } {
  let total = 0;
  let valid = 0;
  for (const sample of item.samples) {
    const counts = resolvePingSampleCounts(sample);
    total += counts.total;
    valid += counts.valid;
  }
  return { total, valid };
}

export function isIpv4Blocked(input: {
  online: boolean | null | undefined;
  ipv4?: string | null;
  ipv6?: string | null;
  items: readonly PingItemLike[];
}): boolean {
  if (input.online !== true) return false;
  if (!input.ipv4?.trim()) return false;
  const hasIpv6 = Boolean(input.ipv6?.trim());

  // 只认能识别运营商的三网任务，别的自定义 ping 任务不参与判定。
  const carrierItems = input.items.filter(
    (item) => classifyPingCarrier(item.taskName, item.taskTarget) != null,
  );
  const ipv4Items = carrierItems.filter((item) => !isIpv6Task(item));
  const ipv6Items = carrierItems.filter(isIpv6Task);
  // 有 IPv6 却没绑 v6 任务：没有对照数据，不判定；无 IPv6 不要求对照。
  if (hasIpv6 && ipv6Items.length === 0) return false;

  const ipv4WithData = ipv4Items
    .map((item) => ({ item, ...sampleCounts(item) }))
    .filter((entry) => entry.total > 0);
  if (ipv4WithData.length < MIN_IPV4_TASKS_WITH_DATA) return false;
  if (
    !ipv4WithData.some(
      (entry) => (entry.item.taskType ?? "").toLowerCase() === "tcp",
    )
  ) {
    return false;
  }
  const ipv4Total = ipv4WithData.reduce((sum, entry) => sum + entry.total, 0);
  if (ipv4Total < MIN_IPV4_TOTAL_SAMPLES) return false;
  if (ipv4WithData.some((entry) => entry.valid > 0)) return false;

  if (!hasIpv6) return true;
  return ipv6Items.some((item) => {
    const { valid } = sampleCounts(item);
    return (
      valid >= MIN_IPV6_VALID_SAMPLES &&
      (item.loss == null || item.loss < 100)
    );
  });
}
