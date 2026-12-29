import { describe, expect, it } from "vitest";
import type { HomeNodeSummary } from "@/services/wsStore";
import {
  filterNodesByGroupSelection,
  getGroupFilterOptions,
  getHomeGroupOptions,
  getHomeGroupOptionsWithCounts,
  normalizeHomeGroupOrder,
  sortHomeGroupOptions,
  sortHomeGroupOptionsWithCounts,
  UNGROUPED_GROUP,
  HOME_ALL_GROUP,
} from "@/utils/homeNodes";

function node(partial: Partial<HomeNodeSummary> & Pick<HomeNodeSummary, "uuid">): HomeNodeSummary {
  return {
    group: "",
    hidden: false,
    region: "",
    online: true,
    trafficDown: 0,
    trafficUp: 0,
    netDown: 0,
    netUp: 0,
    connectionsTcp: 0,
    connectionsUdp: 0,
    cpuCores: 0,
    cpuPct: 0,
    ramUsed: 0,
    ramTotal: 0,
    ramPct: 0,
    diskUsed: 0,
    diskTotal: 0,
    diskPct: 0,
    load1: 0,
    pingLoss: null,
    weight: 0,
    ...partial,
  };
}

describe("home node helpers", () => {
  it("builds group tabs from non-empty backend groups and keeps first-seen order", () => {
    expect(
      getHomeGroupOptions([
        node({ uuid: "a", group: "US 美国" }),
        node({ uuid: "b", group: "HK 香港" }),
        node({ uuid: "c", group: "US 美国" }),
        node({ uuid: "d", group: "" }),
      ]),
    ).toEqual(["US 美国", "HK 香港"]);
  });

  // Doraemon 定制：分组胶囊计数与地区统一——trim 后聚合、未分组不计入任何分组。
  it("counts nodes per trimmed group and keeps first-seen order", () => {
    expect(
      getHomeGroupOptionsWithCounts([
        node({ uuid: "a", group: "oracle" }),
        node({ uuid: "b", group: " game " }),
        node({ uuid: "c", group: "oracle" }),
        node({ uuid: "d", group: "" }),
        node({ uuid: "e", group: "  " }),
      ]),
    ).toEqual([
      { label: "oracle", count: 2 },
      { label: "game", count: 1 },
    ]);
  });

  it("sorts counted group options by configured order with counts attached", () => {
    expect(
      sortHomeGroupOptionsWithCounts(
        [
          { label: "oracle", count: 3 },
          { label: "game", count: 2 },
          { label: "hua", count: 1 },
        ],
        ["hua", "oracle"],
      ),
    ).toEqual([
      { label: "hua", count: 1 },
      { label: "oracle", count: 3 },
      { label: "game", count: 2 },
    ]);
  });
});

describe("home group ordering", () => {
  it("normalizeHomeGroupOrder trims, drops empties, dedupes arrays and delimited text", () => {
    expect(normalizeHomeGroupOrder([" A ", "B", "A", "", null, "B"])).toEqual(["A", "B"]);
    expect(normalizeHomeGroupOrder("JP, US\nHK；JP")).toEqual(["JP", "US", "HK"]);
    expect(normalizeHomeGroupOrder(undefined)).toEqual([]);
    expect(normalizeHomeGroupOrder(42)).toEqual([]);
  });

  it("returns the original order when no custom order is set", () => {
    const groups = ["US", "HK", "JP"];
    expect(sortHomeGroupOptions(groups, [])).toBe(groups);
  });

  it("places configured groups first, then appends the rest in original order", () => {
    expect(sortHomeGroupOptions(["US", "HK", "JP", "SG"], ["JP", "US"])).toEqual([
      "JP",
      "US",
      "HK",
      "SG",
    ]);
  });

  it("ignores configured groups that no longer exist and never duplicates", () => {
    expect(sortHomeGroupOptions(["US", "HK"], ["GONE", "HK", "HK"])).toEqual(["HK", "US"]);
  });
});

// Doraemon 定制 v1.0.73：详情页服务器列表分组筛选。
describe("sidebar group filter", () => {
  const nodes = [
    { uuid: "a", group: "dan" },
    { uuid: "b", group: " game " },
    { uuid: "c", group: "dan" },
    { uuid: "d", group: "" },
    { uuid: "e", group: "  " },
  ];

  it("counts groups like home capsules, honors homeGroupOrder, counts ungrouped", () => {
    expect(getGroupFilterOptions(nodes, [])).toEqual({
      groups: [
        { label: "dan", count: 2 },
        { label: "game", count: 1 },
      ],
      ungroupedCount: 2,
    });
    expect(getGroupFilterOptions(nodes, ["game", "dan"]).groups.map((g) => g.label)).toEqual([
      "game",
      "dan",
    ]);
  });

  it("defaults to all, filters by group, and isolates ungrouped nodes", () => {
    expect(filterNodesByGroupSelection(nodes, HOME_ALL_GROUP)).toBe(nodes);
    expect(filterNodesByGroupSelection(nodes, "dan").map((n) => n.uuid)).toEqual(["a", "c"]);
    expect(filterNodesByGroupSelection(nodes, "game").map((n) => n.uuid)).toEqual(["b"]);
    expect(filterNodesByGroupSelection(nodes, UNGROUPED_GROUP).map((n) => n.uuid)).toEqual([
      "d",
      "e",
    ]);
    expect(filterNodesByGroupSelection(nodes, "不存在的组")).toEqual([]);
  });
});
