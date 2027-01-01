import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAllNodeMeta, useVisibleNodeUuids } from "@/hooks/useNode";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { setPingBindingResolver } from "@/services/wsStore";
import type {
  PingOverviewBucket,
  PingOverviewItem,
  PingRecord,
  PingTask,
  PingTaskStats,
} from "@/types/komari";
import { withTimeoutSignal } from "@/utils/abort";
import { collectMatchingNodeUuids } from "@/utils/nodeIdentity";
import { resolvePingSampleCounts } from "@/utils/pingMetrics";
import { resolvePublicPingTaskIds } from "@/utils/pingTasks";

const DEFAULT_PING_REFRESH_INTERVAL = 120_000;
const MIN_PING_REFRESH_INTERVAL = 30_000;
const MAX_PING_REFRESH_INTERVAL = 300_000;
// 首页延迟图表最多显示 24 个 bucket。metric API 返回的是聚合区间而不是瞬时点，
// 绘制时要把较粗的后端区间投影到它覆盖的可视 bucket，同时保持卡片密度一致。
const MAX_VISIBLE_HOMEPAGE_PING_BUCKETS = 20; // 默认 20 桶保柱宽 7px，设置可改（见 pingBarBucketCount）。

export const EMPTY_PING: PingOverviewItem = {
  client: "",
  isAssigned: false,
  lastValue: null,
  samples: [],
  max: 1,
  loss: null,
};

// 未绑定节点的快照。必须是模块级常量:useSyncExternalStore 要求 getSnapshot 返回稳定引用。
const EMPTY_PING_LIST: PingOverviewItem[] = [];

interface PingOverviewMapResult {
  assignmentKey: string;
  intervalMs: number;
  items: Map<string, PingOverviewItem[]>;
  taskIdsByClient: Map<string, number[]>;
}

type Listener = () => void;

function toTimestamp(value: string | number) {
  if (typeof value === "number") {
    return value > 1_000_000_000_000 ? value : value * 1000;
  }
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function normalizeRefreshInterval(seconds: number | null | undefined) {
  if (!Number.isFinite(seconds) || !seconds || seconds <= 0) {
    return DEFAULT_PING_REFRESH_INTERVAL;
  }

  return Math.min(
    MAX_PING_REFRESH_INTERVAL,
    Math.max(MIN_PING_REFRESH_INTERVAL, seconds * 1000),
  );
}

function normalizeVisibleUuids(uuids: string[]) {
  return Array.from(new Set(uuids.filter(Boolean))).sort((left, right) =>
    left.localeCompare(right),
  );
}

function equalSamples(
  a: PingOverviewItem["samples"],
  b: PingOverviewItem["samples"],
) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i]?.time !== b[i]?.time ||
      a[i]?.value !== b[i]?.value ||
      a[i]?.count !== b[i]?.count ||
      a[i]?.loss !== b[i]?.loss
    ) {
      return false;
    }
  }
  return true;
}

function equalPingItem(a: PingOverviewItem | undefined, b: PingOverviewItem | undefined) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.client === b.client &&
    a.isAssigned === b.isAssigned &&
    a.taskId === b.taskId &&
    a.taskName === b.taskName &&
    a.taskType === b.taskType &&
    a.taskTarget === b.taskTarget &&
    a.lastValue === b.lastValue &&
    a.metricIntervalMs === b.metricIntervalMs &&
    a.max === b.max &&
    a.loss === b.loss &&
    equalSamples(a.samples, b.samples)
  );
}

function equalPingItems(
  a: PingOverviewItem[] | undefined,
  b: PingOverviewItem[] | undefined,
) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((item, index) => equalPingItem(item, b[index]));
}

export function buildPingOverviewItems(
  taskId: number,
  records: PingRecord[],
  metricStats: PingTaskStats[] = [],
  metricIntervalSeconds?: number,
  taskName?: string,
  // Doraemon 定制：透传任务类型/目标，供按运营商选 TCP 任务。
  taskType?: string,
  taskTarget?: string,
) {
  const metricIntervalMs =
    typeof metricIntervalSeconds === "number" &&
    Number.isFinite(metricIntervalSeconds) &&
    metricIntervalSeconds > 0
      ? metricIntervalSeconds * 1000
      : undefined;
  const selectedRecords = records.filter((record) => record.task_id === taskId);
  const grouped = new Map<string, Array<(typeof selectedRecords)[number]>>();
  const lossStatsByClient = new Map<string, { total: number; lost: number }>();

  for (const record of selectedRecords) {
    if (!record.client) continue;
    const current = grouped.get(record.client);
    if (current) current.push(record);
    else grouped.set(record.client, [record]);

    const stats = lossStatsByClient.get(record.client) ?? { total: 0, lost: 0 };
    const counts = resolvePingSampleCounts(record);
    stats.total += counts.total;
    stats.lost += counts.lost;
    lossStatsByClient.set(record.client, stats);
  }

  const result = new Map<string, PingOverviewItem>();
  const statsByClient = new Map(
    metricStats
      .filter((stat) => stat.taskId === taskId)
      .map((stat) => [stat.client, stat] as const),
  );
  const clients = new Set([...grouped.keys(), ...statsByClient.keys()]);

  for (const client of clients) {
    const clientRecords = grouped.get(client) ?? [];
    const sorted = [...clientRecords].sort(
      (left, right) => toTimestamp(left.time) - toTimestamp(right.time),
    );
    const latestRecord = sorted[sorted.length - 1];
    const samples: PingOverviewItem["samples"] = [];
    let max = 1;

    for (let i = 0; i < sorted.length; i++) {
      const record = sorted[i];
      const value = record.value;
      const time = toTimestamp(record.time);
      if (time > 0) {
        samples.push({
          time,
          value,
          count: "count" in record && typeof record.count === "number" ? record.count : undefined,
          loss: "loss" in record && typeof record.loss === "number" ? record.loss : undefined,
        });
      }
      if (value > max) {
        max = value;
      }
    }

    const lossStats = lossStatsByClient.get(client);
    const serverStats = statsByClient.get(client);
    result.set(client, {
      client,
      isAssigned: true,
      taskId,
      taskName,
      taskType,
      taskTarget,
      lastValue:
        serverStats?.latest ??
        (latestRecord && latestRecord.value >= 0 ? latestRecord.value : null),
      metricIntervalMs,
      samples,
      max: serverStats?.max ?? max,
      loss:
        serverStats?.loss ??
        (lossStats?.total ? (lossStats.lost / lossStats.total) * 100 : null),
    });
  }

  return result;
}

function resolveSelectedTasks(
  clientUuids: string[],
  tasks: PingTask[],
  selectedTaskIds: number[],
) {
  const selectedTasksByClient = new Map<string, number[]>();
  const publicAssignments = resolvePublicPingTaskIds(tasks, selectedTaskIds);

  for (const uuid of clientUuids) {
    const taskIds = publicAssignments.get(uuid);
    if (taskIds && taskIds.length > 0) {
      selectedTasksByClient.set(uuid, taskIds);
    }
  }

  return selectedTasksByClient;
}

function buildAssignmentKey(selectedTasksByClient: Map<string, number[]>) {
  return Array.from(selectedTasksByClient.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([uuid, taskIds]) => `${uuid}:${taskIds.join(",")}`)
    .join("|");
}

// 限制 RPC 与兼容接口组成的整条回退链，避免一次刷新长期占住轮询。
const PING_REQUEST_TIMEOUT_MS = 35_000;

interface PreviousPingOverview {
  assignmentKey: string;
  items: ReadonlyMap<string, PingOverviewItem[]>;
}

function assignedEmptyPing(
  client: string,
  taskId: number,
  taskName?: string,
  taskType?: string,
  taskTarget?: string,
): PingOverviewItem {
  return {
    client,
    isAssigned: true,
    taskId,
    taskName,
    taskType,
    taskTarget,
    lastValue: null,
    samples: [],
    max: 1,
    loss: null,
  };
}

async function buildOverviewMap(
  hours: number,
  clientUuids: string[],
  configuredTaskIds: number[],
  signal?: AbortSignal,
  previous?: PreviousPingOverview,
): Promise<PingOverviewMapResult> {
  const normalizedUuids = normalizeVisibleUuids(clientUuids);
  if (normalizedUuids.length === 0) {
    return {
      assignmentKey: "",
      intervalMs: DEFAULT_PING_REFRESH_INTERVAL,
      items: new Map<string, PingOverviewItem[]>(),
      taskIdsByClient: new Map<string, number[]>(),
    };
  }

  const { getPingOverviewBatch, getPublicPingTasks } = await import("@/services/api");
  const publicTasks = await getPublicPingTasks();
  const publicTaskById = new Map(publicTasks.map((task) => [task.id, task] as const));
  const selectedTasksByClient = resolveSelectedTasks(
    normalizedUuids,
    publicTasks,
    configuredTaskIds,
  );
  const selectedTaskIds = Array.from(
    new Set(Array.from(selectedTasksByClient.values()).flat()),
  ).sort((left, right) => left - right);
  const assignmentKey = buildAssignmentKey(selectedTasksByClient);

  if (selectedTaskIds.length === 0) {
    return {
      assignmentKey: "",
      intervalMs: DEFAULT_PING_REFRESH_INTERVAL,
      items: new Map<string, PingOverviewItem[]>(),
      taskIdsByClient: selectedTasksByClient,
    };
  }

  // Doraemon 定制 v1.0.77：全部任务合并一次查询，不再逐任务发请求等齐；
  // records/stats 自带 task_id，逐任务拆分仍走 buildPingOverviewItems 过滤。
  // 合并请求失败时整批回退上一轮数据（下方 successfulTaskIds 为空即回退）。
  const itemsByTask = new Map<number, Map<string, PingOverviewItem>>();
  const taskNames = new Map<number, string>();
  const taskMetas = new Map<number, { type?: string; target?: string }>();
  const successfulTaskIds = new Set<number>();
  const refreshIntervals: number[] = [];

  try {
    const overview = await withTimeoutSignal(
      (requestSignal) =>
        getPingOverviewBatch(hours, normalizedUuids, { signal: requestSignal }),
      PING_REQUEST_TIMEOUT_MS,
      signal,
    );
    const { records, tasks, stats, intervalSeconds } = overview;
    for (const taskId of selectedTaskIds) {
      successfulTaskIds.add(taskId);
      const task = tasks.find((entry) => entry.id === taskId) ?? publicTaskById.get(taskId);
      const taskName = task?.name?.trim() || undefined;
      if (taskName) taskNames.set(taskId, taskName);
      taskMetas.set(taskId, { type: task?.type, target: task?.target });
      itemsByTask.set(
        taskId,
        buildPingOverviewItems(
          taskId,
          records,
          stats,
          intervalSeconds,
          taskName,
          task?.type,
          task?.target,
        ),
      );
      refreshIntervals.push(normalizeRefreshInterval(task?.interval));
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    // 合并请求失败：successfulTaskIds 保持空，下方逐任务回退上一轮/占位。
  }

  const items = new Map<string, PingOverviewItem[]>();
  for (const [uuid, taskIds] of selectedTasksByClient) {
    // 上一轮同一 assignment 下该节点的序列，用于对失败的任务做逐任务保留 —— 每个任务位
    // 各自回退，一个任务超时不会把其他任务的数据一起清空。
    const previousItems =
      previous?.assignmentKey === assignmentKey ? previous.items.get(uuid) : undefined;

    items.set(
      uuid,
      taskIds.map((taskId) => {
        if (!successfulTaskIds.has(taskId)) {
          return (
            previousItems?.find((item) => item.taskId === taskId) ??
            assignedEmptyPing(
              uuid,
              taskId,
              taskNames.get(taskId),
              taskMetas.get(taskId)?.type,
              taskMetas.get(taskId)?.target,
            )
          );
        }
        return (
          itemsByTask.get(taskId)?.get(uuid) ??
          assignedEmptyPing(
            uuid,
            taskId,
            taskNames.get(taskId),
            taskMetas.get(taskId)?.type,
            taskMetas.get(taskId)?.target,
          )
        );
      }),
    );
  }

  return {
    assignmentKey,
    intervalMs:
      refreshIntervals.length > 0
        ? Math.min(...refreshIntervals)
        : DEFAULT_PING_REFRESH_INTERVAL,
    items,
    taskIdsByClient: selectedTasksByClient,
  };
}

interface PingOverviewStoreState {
  assignmentKey: string;
  intervalMs: number;
  items: Map<string, PingOverviewItem[]>;
}

// Doraemon 定制 v1.0.77：上一轮 ping 条数据存 sessionStorage，刷新时先填
// 上次的条再后台刷新，不再卡片先出、条空白等接口。只存 5 分钟内的。
const PING_CACHE_KEY = "komari:ping-overview-cache";
const PING_CACHE_MAX_AGE_MS = 5 * 60 * 1000;

function loadPingCache(): PingOverviewStoreState {
  try {
    const raw = sessionStorage.getItem(PING_CACHE_KEY);
    if (!raw) throw new Error("empty");
    const parsed = JSON.parse(raw) as {
      savedAt: number;
      assignmentKey: string;
      intervalMs: number;
      items: Array<[string, PingOverviewItem[]]>;
    };
    if (Date.now() - parsed.savedAt > PING_CACHE_MAX_AGE_MS) throw new Error("stale");
    return {
      assignmentKey: parsed.assignmentKey,
      intervalMs: parsed.intervalMs,
      items: new Map(parsed.items),
    };
  } catch {
    return {
      assignmentKey: "",
      intervalMs: DEFAULT_PING_REFRESH_INTERVAL,
      items: new Map(),
    };
  }
}

function savePingCache(state: PingOverviewStoreState) {
  try {
    sessionStorage.setItem(
      PING_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        assignmentKey: state.assignmentKey,
        intervalMs: state.intervalMs,
        items: Array.from(state.items.entries()),
      }),
    );
  } catch {
    // 存储不可用/超限时静默，不影响正常刷新。
  }
}

let pingOverviewState: PingOverviewStoreState = loadPingCache();
let scheduledVisibleUuids: string[] = [];
let scheduledPingTaskIds: number[] = [];
// Doraemon 定制 v1.0.78：屏幕顺序（展示排序）与一屏张数，只决定条的
// 提交顺序，不参与 selectionKey，排序/筛选变化不因此重拉数据。
let scheduledScreenOrder: string[] = [];
let scheduledScreenChunkSize = 8;
let scheduledSelectionKey = "";
let currentTaskIdsByClient = new Map<string, number[]>();
let pingRefreshInFlight = false;
let pingRefreshTimer: number | null = null;
let pingAbortController: AbortController | null = null;
let activeConsumers = 0;
const pingListeners = new Map<string, Set<Listener>>();

function schedulePingRefresh(intervalMs: number) {
  if (pingRefreshTimer != null) {
    window.clearTimeout(pingRefreshTimer);
    pingRefreshTimer = null;
  }
  // 没有组件消费 overview 时就停止轮询。等有消费者再次挂载时，
  // 由 ensurePingOverviewStarted 重新启动整条链路。
  if (activeConsumers <= 0) return;
  pingRefreshTimer = window.setTimeout(() => {
    pingRefreshTimer = null;
    void refreshPingOverview();
  }, intervalMs);
}

function stopPingPolling() {
  if (pingRefreshTimer != null) {
    window.clearTimeout(pingRefreshTimer);
    pingRefreshTimer = null;
  }
  // 中止进行中的 refresh（如果有），让它的请求和带宽在 teardown 时立刻释放；
  // refreshPingOverview 会把已 abort 的 signal 当成非当前，跳过 commit/重新调度。
  if (pingAbortController) {
    pingAbortController.abort();
    pingAbortController = null;
  }
}

function commitPingOverview(
  assignmentKey: string,
  intervalMs: number,
  items: Map<string, PingOverviewItem[]>,
  taskIdsByClient: Map<string, number[]>,
) {
  const prevItems = pingOverviewState.items;
  const nextItems = new Map<string, PingOverviewItem[]>();
  const touched = new Set<string>();
  const keys = new Set<string>([...prevItems.keys(), ...items.keys()]);

  for (const key of keys) {
    const prev = prevItems.get(key);
    const next = items.get(key);

    if (!next) {
      // buildOverviewMap 对每个被选中的 client 都会产出占位项，所以一个 key 缺失只可能是该
      // client 离开了选择集（assignmentKey 必然随之改变）。直接丢弃旧条目并通知订阅者。
      if (prev) touched.add(key);
      continue;
    }

    if (equalPingItems(prev, next)) {
      nextItems.set(key, prev ?? next);
      continue;
    }

    nextItems.set(key, next);
    touched.add(key);
  }

  // 实时帧解析器不订阅 overview item 变化；即使可视数据完全相同，也要先同步
  // 后台任务分配（例如所有节点刚被隐藏、任务 clients 被清空）。
  currentTaskIdsByClient = taskIdsByClient;

  if (
    pingOverviewState.assignmentKey === assignmentKey &&
    pingOverviewState.intervalMs === intervalMs &&
    touched.size === 0 &&
    nextItems.size === prevItems.size
  ) {
    return;
  }

  pingOverviewState = {
    assignmentKey,
    intervalMs,
    items: nextItems,
  };
  if (nextItems.size > 0) savePingCache(pingOverviewState);

  for (const key of touched) {
    const listeners = pingListeners.get(key);
    if (!listeners) continue;
    for (const listener of listeners) listener();
  }
}

// Doraemon 定制 v1.0.78：按屏幕顺序分屏切分 uuid（第一屏→第二屏→
// 第三屏），不在展示顺序里的（如筛选外节点）排最后。实测子集查询与
// 全量耗时相同（固定开销主导），拆请求只增服务端负担，故保持单次
// 合并查询，改为分帧提交：可见条先填、其余依次补，分散同帧重渲染。
export function chunkUuidsByScreenOrder(
  screenOrder: string[],
  allUuids: string[],
  chunkSize: number,
): string[][] {
  const size = Math.max(1, Math.floor(chunkSize) || 1);
  const all = new Set(allUuids);
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const uuid of screenOrder) {
    if (all.has(uuid) && !seen.has(uuid)) {
      seen.add(uuid);
      ordered.push(uuid);
    }
  }
  for (const uuid of allUuids) {
    if (!seen.has(uuid)) ordered.push(uuid);
  }
  const chunks: string[][] = [];
  for (let index = 0; index < ordered.length; index += size) {
    chunks.push(ordered.slice(index, index + size));
  }
  return chunks;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

// 分屏提交一屏的条：只合并本屏 uuid，其余保持上一轮/缓存先填的值，
// 不空白等待；最后一屏提交后才写 sessionStorage 缓存。
function commitPingOverviewChunk(
  assignmentKey: string,
  intervalMs: number,
  items: Map<string, PingOverviewItem[]>,
  taskIdsByClient: Map<string, number[]>,
  chunkUuids: string[],
  isLastChunk: boolean,
) {
  currentTaskIdsByClient = taskIdsByClient;
  const nextItems = new Map(pingOverviewState.items);
  const touched: string[] = [];
  for (const uuid of chunkUuids) {
    const next = items.get(uuid);
    if (!next) continue;
    if (equalPingItems(nextItems.get(uuid), next)) continue;
    nextItems.set(uuid, next);
    touched.push(uuid);
  }
  // 选择集外的旧条目在最后一屏统一清掉，避免分屏中途误删未填的屏。
  if (isLastChunk) {
    for (const key of Array.from(nextItems.keys())) {
      if (!items.has(key)) {
        nextItems.delete(key);
        touched.push(key);
      }
    }
  }
  pingOverviewState = { assignmentKey, intervalMs, items: nextItems };
  if (isLastChunk && nextItems.size > 0) savePingCache(pingOverviewState);
  for (const key of touched) {
    const listeners = pingListeners.get(key);
    if (!listeners) continue;
    for (const listener of listeners) listener();
  }
}

async function refreshPingOverview() {
  if (pingRefreshInFlight) return;

  pingRefreshInFlight = true;
  const selectionKey = scheduledSelectionKey;
  const controller = new AbortController();
  pingAbortController = controller;
  const { signal } = controller;
  // 判断当前请求是否仍然有效（没被中止，且可见节点/任务选择均未变化）。
  const isCurrent = () =>
    !signal.aborted && selectionKey === scheduledSelectionKey;

  try {
    if (scheduledVisibleUuids.length === 0) {
      commitPingOverview("", DEFAULT_PING_REFRESH_INTERVAL, new Map(), new Map());
      return;
    }

    const next = await buildOverviewMap(
      1,
      scheduledVisibleUuids,
      scheduledPingTaskIds,
      signal,
      pingOverviewState,
    );
    if (isCurrent()) {
      // Doraemon 定制 v1.0.78：按屏幕顺序分屏提交，第一屏先填，第二、
      // 第三屏在后台逐帧提前补齐，不等滚动，滚下去时已经填好。
      const chunks = chunkUuidsByScreenOrder(
        scheduledScreenOrder,
        Array.from(next.items.keys()),
        scheduledScreenChunkSize,
      );
      for (let index = 0; index < chunks.length; index += 1) {
        if (!isCurrent()) return;
        commitPingOverviewChunk(
          next.assignmentKey,
          next.intervalMs,
          next.items,
          next.taskIdsByClient,
          chunks[index],
          index === chunks.length - 1,
        );
        if (index < chunks.length - 1) await nextFrame();
      }
      if (isCurrent()) schedulePingRefresh(next.intervalMs);
    }
  } catch {
    if (isCurrent()) {
      schedulePingRefresh(DEFAULT_PING_REFRESH_INTERVAL);
    }
  } finally {
    pingRefreshInFlight = false;
    if (pingAbortController === controller) pingAbortController = null;
    // 只要消费者还想轮询但队列里没有任务，就恢复轮询。这覆盖了执行中途 assignment
    // 变化（上面那次跑会跳过 commit）以及 abort/重新挂载竞态（如 StrictMode:
    // mount→stop(abort)→mount），后者里被 abort 的那次不能负责重新调度。成功或失败
    // 的一次已经设过 timer，所以稳态下这里是 no-op。
    if (
      activeConsumers > 0 &&
      scheduledVisibleUuids.length > 0 &&
      pingRefreshTimer == null
    ) {
      void refreshPingOverview();
    }
  }
}

function ensurePingOverviewStarted(visibleUuids: string[], selectedTaskIds: number[]) {
  const normalizedVisibleUuids = normalizeVisibleUuids(visibleUuids);
  const normalizedTaskIds = Array.from(new Set(selectedTaskIds)).sort(
    (left, right) => left - right,
  );
  const selectionKey = `${normalizedVisibleUuids.join("|")}::${normalizedTaskIds.join(",")}`;

  if (scheduledSelectionKey !== selectionKey) {
    scheduledVisibleUuids = normalizedVisibleUuids;
    scheduledPingTaskIds = normalizedTaskIds;
    scheduledSelectionKey = selectionKey;

    pingAbortController?.abort();

    if (pingRefreshTimer != null) {
      window.clearTimeout(pingRefreshTimer);
      pingRefreshTimer = null;
    }
    void refreshPingOverview();
    return;
  }

  // 只要没有待处理请求、也没有已调度的 tick 就重启——这同时覆盖首次挂载
  // 和轮询被停止后的恢复。
  if (
    normalizedVisibleUuids.length > 0 &&
    !pingRefreshInFlight &&
    pingRefreshTimer == null
  ) {
    void refreshPingOverview();
  }
}

function subscribeToPingItem(uuid: string, listener: Listener) {
  let listeners = pingListeners.get(uuid);
  if (!listeners) {
    listeners = new Set();
    pingListeners.set(uuid, listeners);
  }
  listeners.add(listener);

  return () => {
    listeners?.delete(listener);
    if (listeners && listeners.size === 0) {
      pingListeners.delete(uuid);
    }
  };
}

function getPingSnapshot(uuid: string) {
  return pingOverviewState.items.get(uuid) ?? EMPTY_PING_LIST;
}

export function useHomepagePingOverview(
  screenOrder: string[] = [],
  screenChunkSize = 8,
) {
  const { data: me } = useAuth();
  const visibleUuids = useVisibleNodeUuids(me?.logged_in === true);
  const allMeta = useAllNodeMeta();
  const themeSettings = useThemeSettings();

  // 主题级隐藏节点首页已不渲染,这里也从 overview 拉取里剔除——否则仍会为其绑定的
  // ping 任务发请求、做聚合,纯属无效网络/计算开销。名称匹配需要完整 meta。
  const hiddenUuids = useMemo(
    () => collectMatchingNodeUuids(allMeta, themeSettings.hiddenNodes),
    [allMeta, themeSettings.hiddenNodes],
  );
  const effectiveUuids = useMemo(
    () =>
      hiddenUuids.size > 0
        ? visibleUuids.filter((uuid) => !hiddenUuids.has(uuid))
        : visibleUuids,
    [visibleUuids, hiddenUuids],
  );

  // Doraemon 定制 v1.0.77：挂载即预取 ping 任务列表（与节点/设置数据并行），
  // 不等 themeSettings 就绪才串行发，省掉首轮一条串行等待。
  useEffect(() => {
    void import("@/services/api")
      .then(({ getPublicPingTasks }) => getPublicPingTasks())
      .catch(() => undefined);
  }, []);

  // Doraemon 定制 v1.0.78：同步屏幕顺序供分屏提交用；只更新顺序，
  // 不触发重拉，排序/筛选后下一轮按新顺序填。
  useEffect(() => {
    scheduledScreenOrder = screenOrder;
    scheduledScreenChunkSize = Math.max(1, screenChunkSize);
  }, [screenOrder, screenChunkSize]);

  useEffect(() => {
    if (!themeSettings.isReady) return;
    activeConsumers += 1;
    ensurePingOverviewStarted(effectiveUuids, themeSettings.homepagePingTaskIds);
    return () => {
      activeConsumers -= 1;
      if (activeConsumers <= 0) {
        activeConsumers = 0;
        stopPingPolling();
      }
    };
  }, [
    themeSettings.isReady,
    themeSettings.homepagePingTaskIds,
    effectiveUuids,
  ]);

  // 向 wsStore 注册自动任务解析器，让内嵌 ping 帧按后台 task.clients 提取延迟/丢包。
  // 解析表由 overview 刷新原子更新，最多保留按 weight → id 排序的前三个任务。
  useEffect(() => {
    if (!themeSettings.isReady) return;
    setPingBindingResolver((uuid: string) =>
      currentTaskIdsByClient.get(uuid)?.map(String),
    );
    return () => setPingBindingResolver(null);
  }, [themeSettings.isReady]);
}

// 节点绑定的全部任务序列（按 task id 升序，最多 MAX_HOMEPAGE_PING_TASKS 条）。
// 未绑定时是稳定的空数组引用。
export function useNodePingOverviewList(uuid: string): PingOverviewItem[] {
  const subscribe = useCallback(
    (cb: Listener) => (uuid ? subscribeToPingItem(uuid, cb) : () => undefined),
    [uuid],
  );
  const getSnapshot = useCallback(
    () => (uuid ? getPingSnapshot(uuid) : EMPTY_PING_LIST),
    [uuid],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useNodePingOverview(uuid: string): PingOverviewItem {
  return useNodePingOverviewList(uuid)[0] ?? EMPTY_PING;
}

export function buildPingBuckets(
  ping: Pick<PingOverviewItem, "samples" | "metricIntervalMs">,
  count?: number,
  now = Date.now(),
): PingOverviewBucket[] {
  const totalWindowMs = 60 * 60 * 1000;
  const requestedCount = count ?? MAX_VISIBLE_HOMEPAGE_PING_BUCKETS;
  const boundedRequestedCount =
    Number.isFinite(requestedCount) && requestedCount > 0
      ? Math.min(240, Math.max(1, Math.round(requestedCount)))
      : MAX_VISIBLE_HOMEPAGE_PING_BUCKETS;
  const metricIntervalMs =
    typeof ping.metricIntervalMs === "number" &&
    Number.isFinite(ping.metricIntervalMs) &&
    ping.metricIntervalMs > 0
      ? ping.metricIntervalMs
      : 0;
  const resolvedCount = boundedRequestedCount;
  const bucketMs = totalWindowMs / resolvedCount;
  const windowStart = now - totalWindowMs;
  const totals = new Array<number>(resolvedCount).fill(0);
  const losts = new Array<number>(resolvedCount).fill(0);
  const positiveSums = new Array<number>(resolvedCount).fill(0);
  const positiveCounts = new Array<number>(resolvedCount).fill(0);

  const addSampleToBucket = (
    bucketIndex: number,
    sample: PingOverviewItem["samples"][number],
  ) => {
    const { total: sampleCount, lost: sampleLost, valid: sampleValid } =
      resolvePingSampleCounts(sample);

    totals[bucketIndex] += sampleCount;
    losts[bucketIndex] += sampleLost;
    // 聚合点的 value 已由 metric 适配层恢复为“成功样本均值”，这里按 valid count
    // 加权；旧接口/模拟数据没有 count，仍等价于单样本累加。
    if (sample.value >= 0 && sampleValid > 0) {
      positiveSums[bucketIndex] += sample.value * sampleValid;
      positiveCounts[bucketIndex] += sampleValid;
    }
  };

  for (const sample of ping.samples ?? []) {
    if (metricIntervalMs > bucketMs) {
      const sampleEnd = sample.time + metricIntervalMs;
      if (sampleEnd <= windowStart || sample.time > now) continue;

      // 后端时间戳是聚合桶起点。以每个可视 bucket 的中点判断它属于哪个
      // 聚合区间，相当于对粗粒度数据做 sample-and-hold：不会制造规律性空洞，
      // 也不会因为减少 DOM 数量而让不同节点的柱宽不一致。
      for (let index = 0; index < resolvedCount; index += 1) {
        const midpoint = windowStart + (index + 0.5) * bucketMs;
        if (midpoint >= sample.time && midpoint < sampleEnd) {
          addSampleToBucket(index, sample);
        }
      }
      continue;
    }

    let sampleTime = sample.time;
    if (metricIntervalMs > 0) {
      const sampleEnd = sample.time + metricIntervalMs;
      if (sampleEnd <= windowStart || sample.time > now) continue;
      const overlapStart = Math.max(sample.time, windowStart);
      const overlapEnd = Math.min(sampleEnd, now);
      if (overlapEnd < overlapStart) continue;
      sampleTime = overlapStart + (overlapEnd - overlapStart) / 2;
    } else if (sample.time < windowStart || sample.time > now) {
      continue;
    }

    let bucketIndex = Math.floor((sampleTime - windowStart) / bucketMs);
    if (bucketIndex < 0) continue;
    if (bucketIndex >= resolvedCount) bucketIndex = resolvedCount - 1;
    addSampleToBucket(bucketIndex, sample);
  }

  return Array.from({ length: resolvedCount }, (_, index) => {
    const startAt = windowStart + index * bucketMs;
    const endAt = startAt + bucketMs;
    const total = totals[index];
    const lost = Math.round(losts[index]);
    const positiveCount = positiveCounts[index];

    return {
      index,
      value: positiveCount > 0 ? positiveSums[index] / positiveCount : null,
      loss: total > 0 ? (lost / total) * 100 : null,
      total,
      lost,
      startAt,
      endAt,
    };
  });
}

export function usePingBuckets(
  ping: Pick<PingOverviewItem, "samples" | "metricIntervalMs">,
  count?: number,
): PingOverviewBucket[] {
  const { samples, metricIntervalMs } = ping;
  return useMemo(
    () => buildPingBuckets({ samples, metricIntervalMs }, count),
    [count, metricIntervalMs, samples],
  );
}
