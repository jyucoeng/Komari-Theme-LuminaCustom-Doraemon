import type { HomeNodeStructure } from "@/services/wsStore";
import { getDisplayRegionCode } from "@/utils/geo";

/** 分组/地区只读 group、region；结构态与完整 summary 都能喂进来。 */
type HomeNodeFacet = Pick<HomeNodeStructure, "group" | "region">;

export const HOME_ALL_GROUP = "__all__";
export const HOME_ALL_REGION = "__all__";

export interface HomeGroupOption {
  /** 分组展示名（已 trim），同时用作筛选键。 */
  label: string;
  count: number;
}

export interface HomeRegionOption {
  /** 展示地区代码(如 "US"),同时用作国旗输入与筛选键;无法识别的地区归入 "UN"。 */
  code: string;
  count: number;
}

// 默认地区排序优先级:中国大陆(CN)最前,港澳台紧随,再新加坡/日本/美国,然后欧洲诸国整体一档,
// 其余垫底。列表内每个代码有唯一名次,所以无论数量多少都固定这个顺序。
const REGION_PRIORITY: string[] = ["CN", "HK", "MO", "TW", "SG", "JP", "US"];

// 欧洲诸国(含跨洲但通常并入欧洲的 TR/RU/外高加索),统一排在优先列表之后、其余地区之前。
const EUROPE_CODES = new Set<string>([
  // "EU":geo.ts 会把 Europe/欧洲 解析成 EU,归入本档而非"其余"。
  "EU",
  "GB", "IE", "FR", "DE", "NL", "BE", "LU", "CH", "AT", "IT", "ES", "PT",
  "SE", "NO", "FI", "DK", "IS", "PL", "CZ", "SK", "HU", "RO", "BG", "GR",
  "HR", "SI", "RS", "BA", "ME", "MK", "AL", "LT", "LV", "EE", "UA", "MD",
  "BY", "RU", "TR", "CY", "MT", "LI", "MC", "AD", "SM", "VA", "GE", "AM", "AZ",
]);

function regionRank(code: string): number {
  const index = REGION_PRIORITY.indexOf(code);
  if (index !== -1) return index;
  if (EUROPE_CODES.has(code)) return REGION_PRIORITY.length;
  return REGION_PRIORITY.length + 1;
}

/**
 * 按展示地区代码聚合节点数,按固定地理优先级排序(见 REGION_PRIORITY):中国(大陆优先,含港澳台)
 * → 新加坡 → 日本 → 美国 → 欧洲诸国 → 其余。同一档内(欧洲/其余)再按数量降序、代码升序。
 */
export function getHomeRegionOptions(nodes: HomeNodeFacet[]): HomeRegionOption[] {
  const counts = new Map<string, number>();
  for (const node of nodes) {
    const code = getDisplayRegionCode(node.region);
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return Array.from(counts, ([code, count]) => ({ code, count })).sort(
    (a, b) =>
      regionRank(a.code) - regionRank(b.code) ||
      b.count - a.count ||
      a.code.localeCompare(b.code),
  );
}

export function getHomeGroupLabel(group: string) {
  return group.trim();
}

/** 对一组原始 group 值做 trim、去空、去重,保留首次出现的顺序。 */
export function dedupeGroupLabels(groups: Iterable<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of groups) {
    const label = getHomeGroupLabel(String(raw ?? ""));
    if (!label || seen.has(label)) continue;
    seen.add(label);
    result.push(label);
  }

  return result;
}

export function getHomeGroupOptions(nodes: HomeNodeFacet[]) {
  return dedupeGroupLabels(nodes.map((node) => node.group));
}

// Doraemon 定制：分组胶囊与地区胶囊样式统一，分组也带数字计数；
// 按 trim 后的分组名聚合可见节点数，未分组节点不进任何分组（只计入「全部」），
// 顺序保持首次出现，与 getHomeGroupOptions 一致。
export function getHomeGroupOptionsWithCounts(nodes: HomeNodeFacet[]): HomeGroupOption[] {
  const counts = new Map<string, number>();
  for (const node of nodes) {
    const label = getHomeGroupLabel(node.group);
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, count]) => ({ label, count }));
}

// Doraemon 定制：带计数的分组选项沿用同一套自定义排序（按 label 排，计数跟随）。
export function sortHomeGroupOptionsWithCounts(
  groups: HomeGroupOption[],
  order: string[],
): HomeGroupOption[] {
  if (order.length === 0) return groups;
  const byLabel = new Map(groups.map((group) => [group.label, group]));
  return sortHomeGroupOptions(
    groups.map((group) => group.label),
    order,
  ).map((label) => byLabel.get(label)!);
}

/** 规范化存下来的 group 排序:trim、去空、去重(首次出现的优先)。支持数组或分隔文本。 */
export function normalizeHomeGroupOrder(value: unknown): string[] {
  const rawValues = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,，;；]+/)
      : null;
  if (!rawValues) return [];
  return dedupeGroupLabels(rawValues as Array<string | null | undefined>);
}

/**
 * 按用户配置的 `order` 给 `groups` 排序:仍存在的已配置 group 排在前面(按配置顺序),其余 group
 * 保持原本首次出现的顺序。没设排序时原样返回 `groups`。
 */
export function sortHomeGroupOptions(groups: string[], order: string[]): string[] {
  if (order.length === 0) return groups;

  const available = new Set(groups);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const group of order) {
    if (available.has(group) && !seen.has(group)) {
      seen.add(group);
      result.push(group);
    }
  }
  for (const group of groups) {
    if (!seen.has(group)) {
      seen.add(group);
      result.push(group);
    }
  }

  return result;
}

// Doraemon 定制 v1.0.73：详情页服务器列表分组筛选。选项与首页胶囊同一口径
// （trim 后分组名 + 可见节点计数、homeGroupOrder 排序），另把无分组节点单列
// 「未分组」；筛选键用哨兵值，避免与真实分组名撞名。
export const UNGROUPED_GROUP = "__ungrouped__";

export interface GroupFilterOptions {
  groups: HomeGroupOption[];
  ungroupedCount: number;
}

export function getGroupFilterOptions(
  nodes: Array<{ group: string }>,
  order: string[],
): GroupFilterOptions {
  const facets = nodes.map((node) => ({ group: node.group, region: "" }));
  return {
    groups: sortHomeGroupOptionsWithCounts(getHomeGroupOptionsWithCounts(facets), order),
    ungroupedCount: nodes.filter((node) => !getHomeGroupLabel(node.group)).length,
  };
}

/** 按分组筛选键过滤节点：全部原样返回，未分组只留无分组节点，其余按分组名匹配。 */
export function filterNodesByGroupSelection<T extends { group: string }>(
  nodes: T[],
  selection: string,
): T[] {
  if (selection === HOME_ALL_GROUP) return nodes;
  if (selection === UNGROUPED_GROUP) {
    return nodes.filter((node) => !getHomeGroupLabel(node.group));
  }
  return nodes.filter((node) => getHomeGroupLabel(node.group) === selection);
}
