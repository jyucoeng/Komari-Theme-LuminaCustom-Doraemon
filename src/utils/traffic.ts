// 与后端 computeUsedByType 保持一致，空或未知类型按 max 处理。
export interface TrafficDisplay {
  fraction: number;
  color: string;
  remainingLabel: string;
  /** v1.0.64：无上限标记，数值位显示 ∞，title/aria 写「无限流量」。 */
  unlimited: boolean;
  detail: string;
  typeLabel: string;
  /** Doraemon 定制：卡片「流量」旁的口径标签，直接显示后台原始英文短词（sum/max/min/up/down），无口径数据为空串不显示；中文全称在 typeLabel（title/aria 用）。 */
  typeShortLabel: string;
}

/** v1.0.64：流量不限的数值显示符号与悬停/无障碍文字说明。 */
export const UNLIMITED_TRAFFIC_SYMBOL = "∞";
export const UNLIMITED_TRAFFIC_LABEL = "无限流量";

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * 按节点的 `traffic_limit_type` 从累计上/下行总量算出已用流量。默认(空/未知)为 "max",与后端一致。
 */
export function computeTrafficUsed(
  type: string | null | undefined,
  up: number,
  down: number,
): number {
  const safeUp = nonNegative(up);
  const safeDown = nonNegative(down);
  switch ((type ?? "").trim().toLowerCase()) {
    case "up":
      return safeUp;
    case "down":
      return safeDown;
    case "sum":
      return safeUp + safeDown;
    case "min":
      return Math.min(safeUp, safeDown);
    case "max":
    default:
      return Math.max(safeUp, safeDown);
  }
}

interface TrafficUsage {
  used: number;
  limit: number;
  unlimited: boolean;
  remaining: number;
  fraction: number;
}

// 首页卡片与实例详情共用同一归约口径。
export function resolveTrafficUsage(
  type: string | null | undefined,
  up: number,
  down: number,
  limit: number,
): TrafficUsage {
  const used = computeTrafficUsed(type, up, down);
  const unlimited = !(limit > 0);
  const remaining = unlimited ? 0 : Math.max(0, limit - used);
  const fraction = unlimited ? 0 : Math.max(0, Math.min(1, used / limit));
  return { used, limit, unlimited, remaining, fraction };
}

// Doraemon 定制：卡片流量指标旁的口径标签——后台 traffic_limit_type 原始值
// 本身就是英文短词（sum/max/min/up/down，空/未知按后端默认 max 计算），
// 标签直接显示原始值（更短，如「流量 · max」），中文全称（总和/取最大/
// 取最小/仅上传/仅下载）由 trafficTypeLabel 提供给 title/aria；
// 空/未知表示无口径数据，返回空串，卡片不显示标签也不报错。
export function trafficTypeShortLabel(type: string | null | undefined): string {
  const normalized = (type ?? "").trim().toLowerCase();
  switch (normalized) {
    case "sum":
    case "max":
    case "min":
    case "up":
    case "down":
      return normalized;
    default:
      return "";
  }
}

// Doraemon 定制：流量口径长标签（列表徽标/筛选枚举/搜索）与后台选项完全一致：
// 总和/取最大/取最小/仅上传/仅下载；空/未知按后端默认 max 显示「取最大」。
export function trafficTypeLabel(type: string | null | undefined): string {
  switch ((type ?? "").trim().toLowerCase()) {
    case "up":
      return "仅上传";
    case "down":
      return "仅下载";
    case "sum":
      return "总和";
    case "min":
      return "取最小";
    case "max":
    default:
      return "取最大";
  }
}
