import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import {
  retainStore,
  getAllNodeMetaSnapshot,
  getHomeNodeStructuresSnapshot,
  getHomeNodeSummariesSnapshot,
  getNodeMetaSnapshot,
  getNodeMetricsSnapshot,
  getNodeTrafficTrendSnapshot,
  getVisibleNodeUuidsSnapshot,
  subscribeHomeNodeStructures,
  subscribeHomeNodeSummaries,
  subscribeAllNodes,
  subscribeStoreStatus,
  subscribeVisibleNodeUuids,
  subscribeToNodeMeta,
  subscribeToNodeMetrics,
  subscribeToNodeTrafficTrend,
  getStoreStatusSnapshot,
  type HomeNodeStructure,
  type HomeNodeSummary,
} from "@/services/wsStore";
import type { NodeInfo, NodeMetrics, TrafficTrendSample } from "@/types/komari";

const noopUnsubscribe = () => undefined;

function useEnsured(enabled = true) {
  useEffect(() => {
    if (enabled) return retainStore();
  }, [enabled]);
}

export function useNodeMeta(uuid: string): NodeInfo | undefined {
  useEnsured();
  return useNodeMetaSnapshot(uuid);
}

function useNodeMetaSnapshot(uuid: string): NodeInfo | undefined {
  const subscribe = useCallback(
    (callback: () => void) => subscribeToNodeMeta(uuid, callback),
    [uuid],
  );
  const getSnapshot = useCallback(() => getNodeMetaSnapshot(uuid), [uuid]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useNodeMetrics(uuid: string, enabled = true): NodeMetrics | undefined {
  useEnsured(enabled);
  return useNodeMetricsSnapshot(uuid, enabled);
}

function useNodeMetricsSnapshot(uuid: string, enabled = true): NodeMetrics | undefined {
  const subscribe = useCallback(
    (callback: () => void) =>
      enabled ? subscribeToNodeMetrics(uuid, callback) : noopUnsubscribe,
    [uuid, enabled],
  );
  const getSnapshot = useCallback(
    () => (enabled ? getNodeMetricsSnapshot(uuid) : undefined),
    [uuid, enabled],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useNodeTrafficTrend(
  uuid: string,
): { up: TrafficTrendSample[]; down: TrafficTrendSample[] } {
  useEnsured();
  return useNodeTrafficTrendSnapshot(uuid);
}

function useNodeTrafficTrendSnapshot(
  uuid: string,
  enabled = true,
): { up: TrafficTrendSample[]; down: TrafficTrendSample[] } {
  const subscribe = useCallback(
    (callback: () => void) =>
      enabled ? subscribeToNodeTrafficTrend(uuid, callback) : noopUnsubscribe,
    [uuid, enabled],
  );
  const getSnapshot = useCallback(
    () => (enabled ? getNodeTrafficTrendSnapshot(uuid) : EMPTY_TREND),
    [uuid, enabled],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

const EMPTY_TREND: { up: TrafficTrendSample[]; down: TrafficTrendSample[] } = {
  up: [],
  down: [],
};

export function useNodeCardSnapshots(uuid: string, live = true) {
  useEnsured();
  // Doraemon 定制 v1.0.40 性能：屏外卡 live=false 时暂停 metrics/trend 订阅，
  // 返回冻结的最后快照（不闪骨架）；滚近恢复订阅即拿最新值。
  const metricsLive = useNodeMetricsSnapshot(uuid, live);
  const trendLive = useNodeTrafficTrendSnapshot(uuid, live);
  const frozenRef = useRef<{ metrics: NodeMetrics | undefined; trend: { up: TrafficTrendSample[]; down: TrafficTrendSample[] } }>({
    metrics: undefined,
    trend: trendLive,
  });
  if (live) {
    frozenRef.current = { metrics: metricsLive, trend: trendLive };
  }
  // v1.0.41 性能修复：屏外卡若从未 live 过（首屏外），冻结快照为空会让卡片
  // 一直停在骨架屏——32 卡 × ~17 块 shimmer 无限动画常驻绘制，是 v1.0.40
  // 长任务不降反升的主因。冻结时无快照就直读 store 当前值（只读不订阅），
  // 卡片渲染真实数据静止展示，滚近恢复订阅。
  return {
    meta: useNodeMetaSnapshot(uuid),
    metrics: live ? metricsLive : (frozenRef.current.metrics ?? getNodeMetricsSnapshot(uuid)),
    trafficTrend: live ? trendLive : (frozenRef.current.metrics ? frozenRef.current.trend : getNodeTrafficTrendSnapshot(uuid)),
  };
}

export function useVisibleNodeUuids(includeHidden = false): string[] {
  useEnsured();
  const getSnapshot = useCallback(
    () => getVisibleNodeUuidsSnapshot(includeHidden),
    [includeHidden],
  );
  return useSyncExternalStore(
    subscribeVisibleNodeUuids,
    getSnapshot,
    getSnapshot,
  );
}

export function useAllNodeMeta(): NodeInfo[] {
  useEnsured();
  return useSyncExternalStore(
    subscribeAllNodes,
    getAllNodeMetaSnapshot,
    getAllNodeMetaSnapshot,
  );
}

const EMPTY_HOME_SUMMARIES: HomeNodeSummary[] = [];

/** 结构态：分组/地区/权重/在线。网速/CPU 抖动不触发重渲染。 */
export function useHomeNodeStructures(): HomeNodeStructure[] {
  useEnsured();
  return useSyncExternalStore(
    subscribeHomeNodeStructures,
    getHomeNodeStructuresSnapshot,
    getHomeNodeStructuresSnapshot,
  );
}

/**
 * 实时汇总：网速/CPU/流量等每 WS tick 可能变。
 * enabled=false 时不订阅，避免首页父级在仅需结构序时被 live 拖着重渲染。
 */
export function useHomeNodeSummaries(enabled = true): HomeNodeSummary[] {
  useEnsured(enabled);
  const subscribe = useCallback(
    (listener: () => void) =>
      enabled ? subscribeHomeNodeSummaries(listener) : noopUnsubscribe,
    [enabled],
  );
  const getSnapshot = useCallback(
    () => (enabled ? getHomeNodeSummariesSnapshot() : EMPTY_HOME_SUMMARIES),
    [enabled],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

const EMPTY_STORE_STATUS = {
  failureStreak: 0,
  hydrated: false,
  nodeInfoError: false,
} as const;

export function useNodeStoreStatus(enabled = true) {
  useEnsured(enabled);
  const subscribe = useCallback(
    (listener: () => void) => (enabled ? subscribeStoreStatus(listener) : noopUnsubscribe),
    [enabled],
  );
  const getSnapshot = useCallback(
    () => (enabled ? getStoreStatusSnapshot() : EMPTY_STORE_STATUS),
    [enabled],
  );
  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );
}
