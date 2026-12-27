import { createContext, useContext } from "react";
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import {
  buildTodayConnectionMetricSamples,
  buildTodayTrafficMetricSamples,
  summarizeTodayTrafficMetrics,
  type TodayConnectionSample,
  type TodayTrafficSample,
  type TodayTrafficStat,
} from "@/utils/trafficStats";

const METRIC_TIMEOUT_MS = 6_000;
const TRAFFIC_STATS_REFRESH_MS = 5 * 60 * 1000;

export interface TodayTrafficStatsResponse {
  rows: TodayTrafficStat[];
  samplesByUuid: Record<string, TodayTrafficSample[]>;
  connectionSamplesByUuid: Record<string, TodayConnectionSample[]>;
  rangeStartMs: number;
  rangeEndMs: number;
  intervalSeconds?: number;
}

export function localDayStartMs(now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

function getTodayTrafficQueryOptions(uuids: string[], now: number, refreshMs = TRAFFIC_STATS_REFRESH_MS) {
  const stableUuids = [...new Set(uuids)].sort();
  const startMs = localDayStartMs(now);
  const uuidSignature = stableUuids.join(",");

  return queryOptions({
    queryKey: ["traffic-stats", "today", startMs, uuidSignature],
    queryFn: async ({ signal }): Promise<TodayTrafficStatsResponse> => {
      const endMs = Date.now();
      const { getTodayTrafficMetrics } = await import("@/services/api");
      const data = await getTodayTrafficMetrics(stableUuids, startMs, endMs, {
        signal,
        timeout: METRIC_TIMEOUT_MS,
      });
      return {
        rows: summarizeTodayTrafficMetrics(data.series, stableUuids),
        samplesByUuid: Object.fromEntries(
          stableUuids.map((uuid) => [
            uuid,
            buildTodayTrafficMetricSamples(data.series, uuid),
          ]),
        ),
        connectionSamplesByUuid: Object.fromEntries(
          stableUuids.map((uuid) => [
            uuid,
            buildTodayConnectionMetricSamples(data.series, uuid),
          ]),
        ),
        rangeStartMs: data.rangeStartMs,
        rangeEndMs: data.rangeEndMs,
        intervalSeconds: data.intervalSeconds,
      };
    },
    enabled: stableUuids.length > 0,
    staleTime: 60_000,
    refetchInterval: refreshMs,
    refetchOnWindowFocus: false,
    retry: 0,
  });
}

export function useTodayTrafficStats(uuids: string[], now: number) {
  const { dataRefreshSec } = useThemeSettings();
  return useQuery(getTodayTrafficQueryOptions(uuids, now, dataRefreshSec * 1000));
}

// Doraemon 定制：首页卡片「本日」流量合计走 context 分发——NodeGrid 一次批量
// 查询（与今日页 preload 同 queryKey 命中缓存），卡片只读自己的合计，严禁逐卡请求。
// 值 null = 无采样，undefined = 加载中/未提供，卡片显示占位不冒充 0。
export type TodayTrafficTotals = Map<string, number | null>;
const EMPTY_TODAY_TOTALS: TodayTrafficTotals = new Map();
const TodayTrafficTotalsContext = createContext<TodayTrafficTotals>(EMPTY_TODAY_TOTALS);
export const TodayTrafficTotalsProvider = TodayTrafficTotalsContext.Provider;

export function useTodayTrafficTotal(uuid: string): number | null | undefined {
  return useContext(TodayTrafficTotalsContext).get(uuid);
}

export function preloadTodayTrafficStats(
  queryClient: QueryClient,
  uuids: string[],
  now = Date.now(),
) {
  if (uuids.length === 0) return Promise.resolve();
  return queryClient.prefetchQuery(getTodayTrafficQueryOptions(uuids, now));
}
