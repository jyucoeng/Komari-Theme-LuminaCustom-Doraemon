import { describe, expect, it } from "vitest";
import { isIpv4Blocked } from "@/utils/ipv4Blocked";
import type { PingOverviewItem } from "@/types/komari";

function item(
  taskName: string,
  taskType: string,
  valid: number,
  total: number,
): PingOverviewItem {
  const loss = total > 0 ? ((total - valid) / total) * 100 : null;
  return {
    client: "node-a",
    isAssigned: true,
    taskName,
    taskType,
    lastValue: valid > 0 ? 200 : null,
    samples:
      total > 0
        ? [{ time: 1, value: valid > 0 ? 200 : -1, count: total, loss }]
        : [],
    max: 1,
    loss,
  };
}

// dan-sjc 形态：ICMP+TCP 三网全丢，TCPv6 正常。
function blockedItems(): PingOverviewItem[] {
  return [
    item("电信", "icmp", 0, 120),
    item("联通", "icmp", 0, 120),
    item("移动", "icmp", 0, 120),
    item("电信TCP", "tcp", 0, 120),
    item("联通TCP", "tcp", 0, 120),
    item("移动TCP", "tcp", 0, 120),
    item("电信TCPv6", "tcp", 110, 120),
    item("联通TCPv6", "tcp", 100, 120),
    item("移动TCPv6", "tcp", 90, 120),
  ];
}

const base = {
  online: true,
  ipv4: "203.0.113.10",
  ipv6: "2001:db8::10",
};

describe("isIpv4Blocked", () => {
  it("marks blocked when all IPv4 carrier tasks lose everything and IPv6 works", () => {
    expect(isIpv4Blocked({ ...base, items: blockedItems() })).toBe(true);
  });

  it("does not mark when any IPv4 task has a valid sample", () => {
    const items = blockedItems();
    items[3] = item("电信TCP", "tcp", 1, 120);
    expect(isIpv4Blocked({ ...base, items })).toBe(false);
  });

  it("does not mark without IPv6 task data", () => {
    const items = blockedItems().filter(
      (entry) => !entry.taskName?.includes("v6"),
    );
    expect(isIpv4Blocked({ ...base, items })).toBe(false);
  });

  it("does not mark when IPv6 tasks are also all lost", () => {
    const items = blockedItems().map((entry) =>
      entry.taskName?.includes("v6")
        ? item(entry.taskName, "tcp", 0, 120)
        : entry,
    );
    expect(isIpv4Blocked({ ...base, items })).toBe(false);
  });

  it("does not mark offline nodes", () => {
    expect(
      isIpv4Blocked({ ...base, online: false, items: blockedItems() }),
    ).toBe(false);
    expect(
      isIpv4Blocked({ ...base, online: null, items: blockedItems() }),
    ).toBe(false);
  });

  it("does not mark when IPv4 was cleared (WARP)", () => {
    expect(
      isIpv4Blocked({ ...base, ipv4: "", items: blockedItems() }),
    ).toBe(false);
    expect(
      isIpv4Blocked({ ...base, ipv4: null, items: blockedItems() }),
    ).toBe(false);
  });

  it("marks IPv4-only nodes without requiring an IPv6 comparison", () => {
    const items = blockedItems().filter(
      (entry) => !entry.taskName?.includes("v6"),
    );
    expect(isIpv4Blocked({ ...base, ipv6: "", items })).toBe(true);
    expect(isIpv4Blocked({ ...base, ipv6: null, items })).toBe(true);
  });

  it("does not mark on ICMP-only loss (ping may just be filtered)", () => {
    const items = blockedItems().filter(
      (entry) => entry.taskType === "icmp" || entry.taskName?.includes("v6"),
    );
    expect(isIpv4Blocked({ ...base, items })).toBe(false);
  });

  it("does not mark with too few IPv4 samples", () => {
    const items = [
      item("电信", "icmp", 0, 2),
      item("联通", "icmp", 0, 2),
      item("电信TCP", "tcp", 0, 2),
      item("电信TCPv6", "tcp", 100, 120),
    ];
    expect(isIpv4Blocked({ ...base, items })).toBe(false);
  });
});
