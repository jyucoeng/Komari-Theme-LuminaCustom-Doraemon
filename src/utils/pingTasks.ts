import type { PingOverviewItem, PingTask } from "@/types/komari";

// 首页卡片最多展示 3 个 Ping 任务（“三网延迟”）。
export const MAX_HOMEPAGE_PING_TASKS = 3;

// Doraemon 定制（TCP 节点原生支持）：候选任务取到 9 个（ICMP 三网 +
// TCP 三网 + TCPv6 三网），展示时再按运营商选有有效样本的那条。
// 不能 ICMP 的节点（icehost-PL、godhost-乌克兰家宽）靠 TCP 任务出数，
// 纯 IPv6 节点（alice）靠 TCPv6 任务；只按 weight 取前 3 会把它们
// 挤在死掉的 ICMP 任务上，卡片只剩「失败」。
export const MAX_CANDIDATE_PING_TASKS = 9;

function taskOrder(left: PingTask, right: PingTask) {
  const leftWeight = Number.isFinite(left.weight) ? left.weight : 0;
  const rightWeight = Number.isFinite(right.weight) ? right.weight : 0;
  return leftWeight - rightWeight || left.id - right.id;
}

/**
 * 直接从 Komari 后台公开的 Ping 任务生成节点 → 候选任务列表。
 * 只有出现在 task.clients 中的节点会进入结果；同一节点最多取前
 * MAX_CANDIDATE_PING_TASKS 个候选，展示选择见 selectDisplayPingItems。
 */
export function resolvePublicPingTaskIds(
  tasks: PingTask[],
  selectedTaskIds: number[] = [],
): Map<string, number[]> {
  const taskIdsByClient = new Map<string, number[]>();
  const selectedSet = new Set(selectedTaskIds);
  const sortedTasks = [...tasks]
    .filter(
      (task) =>
        Number.isSafeInteger(task.id) &&
        task.id > 0 &&
        (selectedSet.size === 0 || selectedSet.has(task.id)),
    )
    .sort(taskOrder);

  for (const task of sortedTasks) {
    const clients = new Set(
      task.clients
        .map((client) => (typeof client === "string" ? client.trim() : ""))
        .filter(Boolean),
    );
    for (const client of clients) {
      const current = taskIdsByClient.get(client);
      if (!current) {
        taskIdsByClient.set(client, [task.id]);
      } else if (
        current.length < MAX_CANDIDATE_PING_TASKS &&
        !current.includes(task.id)
      ) {
        current.push(task.id);
      }
    }
  }

  return taskIdsByClient;
}

// ─── Doraemon 定制：按运营商分类并选有有效样本的任务 ─────────────────────

export type PingCarrier = "ct" | "cu" | "cm";

export const PING_CARRIER_LABELS: Record<PingCarrier, string> = {
  ct: "电信",
  cu: "联通",
  cm: "移动",
};

const CARRIER_ORDER: Record<PingCarrier, number> = { ct: 0, cu: 1, cm: 2 };

/**
 * 从任务名/目标识别运营商：中文名或 gx-ct / gx-cu / gx-cm 这类目标名。
 * 识别不了返回 null（该任务自成一组，不与别人去重）。
 */
export function classifyPingCarrier(
  name: string | undefined,
  target?: string,
): PingCarrier | null {
  const text = `${name ?? ""} ${target ?? ""}`.toLowerCase();
  if (/电信|(?:^|[^a-z])ct(?:[^a-z]|$)/.test(text)) return "ct";
  if (/联通|(?:^|[^a-z])cu(?:[^a-z]|$)/.test(text)) return "cu";
  if (/移动|(?:^|[^a-z])cm(?:[^a-z]|$)/.test(text)) return "cm";
  return null;
}

/** v1.0.65：任务名/目标含 v6 即 IPv6 任务（与 IPv4 被墙判定同口径）。 */
export function isPingIpv6Task(name: string | undefined, target?: string): boolean {
  return /v6/i.test(`${name ?? ""} ${target ?? ""}`);
}

/**
 * v1.0.65：三网胶囊标签区分 v6——v6 任务显示「电信v6/联通v6/移动v6」，
 * v4 保持「电信/联通/移动」；识别不了运营商返回 null（调用方用任务原名）。
 */
export function pingCarrierLabel(
  name: string | undefined,
  target?: string,
): string | null {
  const carrier = classifyPingCarrier(name, target);
  if (!carrier) return null;
  return isPingIpv6Task(name, target)
    ? `${PING_CARRIER_LABELS[carrier]}v6`
    : PING_CARRIER_LABELS[carrier];
}

/** 一条序列的「有效程度」：有延迟样本 > 有数据但全丢 > 空壳。 */
function pingItemScore(item: PingOverviewItem): number {
  let score = 0;
  if (item.lastValue != null && Number.isFinite(item.lastValue)) score += 4;
  if (item.samples.some((sample) => sample.value >= 0)) score += 2;
  if (item.loss != null && item.loss < 100) score += 1;
  // 同等有效时 TCP 优先于 ICMP：能跑 TCP 的节点多半是 ICMP 被挡的。
  if ((item.taskType ?? "").toLowerCase() === "tcp") score += 0.5;
  return score;
}

/**
 * 从候选序列里选展示用的最多 3 条：同一运营商只留一条，优先有有效
 * 样本的（TCP/TCPv6 能救 ICMP 死掉的节点）；全丢包的（如 dan 两台
 * TCP 也全丢）保留一条，卡片空着即可。顺序按电信→联通→移动。
 */
export function selectDisplayPingItems(
  items: PingOverviewItem[],
): PingOverviewItem[] {
  const bestByGroup = new Map<string, { item: PingOverviewItem; index: number }>();
  items.forEach((item, index) => {
    const carrier = classifyPingCarrier(item.taskName, item.taskTarget);
    const group = carrier ?? `task:${item.taskId ?? index}`;
    const current = bestByGroup.get(group);
    if (!current || pingItemScore(item) > pingItemScore(current.item)) {
      bestByGroup.set(group, { item, index });
    }
  });

  return [...bestByGroup.values()]
    .sort((a, b) => {
      const carrierA = classifyPingCarrier(a.item.taskName, a.item.taskTarget);
      const carrierB = classifyPingCarrier(b.item.taskName, b.item.taskTarget);
      const orderA = carrierA ? CARRIER_ORDER[carrierA] : 3 + a.index / 100;
      const orderB = carrierB ? CARRIER_ORDER[carrierB] : 3 + b.index / 100;
      return orderA - orderB;
    })
    .slice(0, MAX_HOMEPAGE_PING_TASKS)
    .map(({ item }) => item);
}
