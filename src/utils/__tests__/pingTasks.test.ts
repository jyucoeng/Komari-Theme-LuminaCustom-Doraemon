import { describe, expect, it } from "vitest";
import {
  classifyPingCarrier,
  isPingIpv6Task,
  MAX_CANDIDATE_PING_TASKS,
  pingCarrierLabel,
  resolvePublicPingTaskIds,
  selectDisplayPingItems,
} from "@/utils/pingTasks";
import type { PingOverviewItem } from "@/types/komari";
import type { PingTask } from "@/types/komari";

function task(id: number, weight: number, clients: string[]): PingTask {
  return {
    id,
    weight,
    clients,
    name: `task-${id}`,
    interval: 60,
    loss: 0,
    type: "icmp",
    target: "",
  };
}

describe("public homepage ping tasks", () => {
  it("uses backend task clients directly and ignores empty client values", () => {
    expect(
      resolvePublicPingTaskIds([
        task(1, 0, ["node-a", " node-b ", ""]),
        task(2, 1, ["node-a"]),
      ]),
    ).toEqual(
      new Map([
        ["node-a", [1, 2]],
        ["node-b", [1]],
      ]),
    );
  });

  it("orders tasks by weight then id rather than response order", () => {
    expect(
      resolvePublicPingTaskIds([
        task(20, 10, ["node-a"]),
        task(3, 1, ["node-a"]),
        task(2, 1, ["node-a"]),
      ]).get("node-a"),
    ).toEqual([2, 3, 20]);
  });

  it("caps each node at the candidate task limit (ICMP+TCP+TCPv6)", () => {
    const tasks = Array.from({ length: MAX_CANDIDATE_PING_TASKS + 2 }, (_, index) =>
      task(index + 1, index, ["node-a"]),
    );
    expect(resolvePublicPingTaskIds(tasks).get("node-a")).toEqual(
      Array.from({ length: MAX_CANDIDATE_PING_TASKS }, (_, index) => index + 1),
    );
  });

  it("limits assignments to selected Ping tasks and treats an empty selection as automatic", () => {
    const tasks = [
      task(1, 0, ["node-a"]),
      task(2, 1, ["node-a"]),
      task(3, 2, ["node-a"]),
    ];

    expect(resolvePublicPingTaskIds(tasks, [3, 1]).get("node-a")).toEqual([1, 3]);
    expect(resolvePublicPingTaskIds(tasks, []).get("node-a")).toEqual([1, 2, 3]);
  });

  it("does not create an assignment for nodes absent from every task", () => {
    const resolved = resolvePublicPingTaskIds([task(1, 0, ["node-a"])]);
    expect(resolved.has("node-without-ping")).toBe(false);
  });
});

// Doraemon 定制：TCP 节点按运营商选有有效样本的任务。
describe("carrier classification and display selection", () => {
  function item(partial: Partial<PingOverviewItem>): PingOverviewItem {
    return {
      client: "node-a",
      isAssigned: true,
      lastValue: null,
      samples: [],
      max: 1,
      loss: null,
      ...partial,
    };
  }

  it("classifies carriers from names and gx targets", () => {
    expect(classifyPingCarrier("广西电信")).toBe("ct");
    expect(classifyPingCarrier(undefined, "gx-nanning-cu-v4.ip.zstaticcdn.com:443")).toBe("cu");
    expect(classifyPingCarrier("gx-cm-v6")).toBe("cm");
    expect(classifyPingCarrier("task-1")).toBeNull();
  });

  it("prefers the TCP task with samples over the dead ICMP task per carrier", () => {
    const selected = selectDisplayPingItems([
      item({ taskId: 1, taskName: "gx-ct", taskType: "icmp", loss: 100 }),
      item({ taskId: 2, taskName: "gx-cu", taskType: "icmp", loss: 100 }),
      item({ taskId: 4, taskName: "gx-ct", taskType: "tcp", lastValue: 180, loss: 0 }),
      item({ taskId: 5, taskName: "gx-cu", taskType: "tcp", lastValue: 200, loss: 3 }),
    ]);
    expect(selected.map((entry) => entry.taskId)).toEqual([4, 5]);
  });

  it("keeps one all-loss task when nothing has samples", () => {
    const selected = selectDisplayPingItems([
      item({ taskId: 1, taskName: "gx-ct", taskType: "icmp", loss: 100 }),
      item({ taskId: 4, taskName: "gx-ct", taskType: "tcp", loss: 100 }),
    ]);
    expect(selected).toHaveLength(1);
  });
});

describe("pingCarrierLabel v6 区分 (v1.0.65)", () => {
  it("v4 任务保持电信/联通/移动", () => {
    expect(pingCarrierLabel("电信")).toBe("电信");
    expect(pingCarrierLabel("联通")).toBe("联通");
    expect(pingCarrierLabel("移动")).toBe("移动");
    expect(pingCarrierLabel("电信TCP", "gx-ct-v4.ip.zstaticcdn.com:443")).toBe("电信");
  });
  it("v6 任务显示电信v6/联通v6/移动v6", () => {
    expect(pingCarrierLabel("电信v6")).toBe("电信v6");
    expect(pingCarrierLabel("联通v6")).toBe("联通v6");
    expect(pingCarrierLabel("移动v6")).toBe("移动v6");
    expect(pingCarrierLabel("电信", "gx-ct-v6.example.com:443")).toBe("电信v6");
    expect(isPingIpv6Task("移动V6")).toBe(true);
    expect(isPingIpv6Task("移动")).toBe(false);
  });
  it("识别不了运营商返回 null", () => {
    expect(pingCarrierLabel("自定义任务v6")).toBeNull();
  });
});
