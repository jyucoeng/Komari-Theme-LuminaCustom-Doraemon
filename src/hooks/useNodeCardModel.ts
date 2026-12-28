import { useMemo, useRef } from "react";
import type { NodeInfo, NodeMetrics } from "@/types/komari";
import { useHourlyClock } from "@/hooks/useClock";
import { useNodeCardSnapshots } from "@/hooks/useNode";
import {
  buildPingBuckets,
  EMPTY_PING,
  useNodePingOverviewList,
} from "@/hooks/usePingOverview";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useAttention } from "@/hooks/useNodeAttention";
import { useNodeHistory } from "@/hooks/useNodeHistory";
import { formatRenewalPrice } from "@/utils/billing";
import { maskPrice, onMaskChange, resolveMask } from "@/utils/maskDisplay";
import { useEffect, useState } from "react";
import { getExpireTextColor } from "@/utils/expireStatus";
import {
  formatBytes,
  formatByteRate,
  formatExpireDays,
  formatRelativeTime,
  formatUptimeDays,
  joinDisplayParts,
  parseTags,
} from "@/utils/format";
import {
  // Doraemon 定制：卡片延迟/丢包数字用用户定的五档色（柱子是另一套渐变）。
  latencyTextColor,
  lossTextColor,
  trafficUsageColor,
} from "@/utils/metricTone";
import {
  resolveTrafficUsage,
  UNLIMITED_TRAFFIC_LABEL,
  UNLIMITED_TRAFFIC_SYMBOL,
  trafficTypeLabel,
  trafficTypeShortLabel,
  type TrafficDisplay,
} from "@/utils/traffic";
import { resolveOsInfo } from "@/components/ui/OsLogo";
import { hasPingSeriesData } from "@/utils/pingMetrics";
import { resolveOfflineSince } from "@/components/node/OfflineOverlay";
import {
  classifyPingCarrier,
  PING_CARRIER_LABELS,
  selectDisplayPingItems,
} from "@/utils/pingTasks";
import { isIpv4Blocked } from "@/utils/ipv4Blocked";
import type { PingOverviewBucket, PingOverviewItem } from "@/types/komari";

export interface NodePingSeries {
  taskId?: number;
  /** 多任务时显示在卡片上的短标签；单任务时为空（沿用“延迟”标题）。 */
  label: string;
  ping: PingOverviewItem;
  buckets: PingOverviewBucket[];
  latencyColor: string;
  lossColor: string;
}

// 把某条 ping 序列所属任务的 WS 实时统计盖到 overview 数据上。
// 只对已绑定的任务生效：没有 taskId 的序列（未绑定节点、模拟延迟）拿不到实时数值，
// 也不该拿——wsStore 对未绑定节点根本不提取 ping 数据。
function applyRealtimePing(
  item: PingOverviewItem,
  metrics: NodeMetrics | undefined,
): PingOverviewItem {
  if (!metrics || item.taskId == null) return item;
  const stats = metrics.pingStats?.[String(item.taskId)];
  if (!stats || (stats.latest == null && stats.loss == null)) return item;

  return {
    ...item,
    lastValue: stats.latest ?? item.lastValue,
    loss: stats.loss ?? item.loss,
    // 后端缓存的近 1 小时统计（avg/min/peak）：实时帧未下发时保留 overview 原值。
    avg: stats.avg ?? item.avg,
    min: stats.min ?? item.min,
    peak: stats.peak ?? item.peak,
  };
}

// Doraemon 定制 v1.0.40 性能：桶只取决于 overview 样本（~60s 刷新），
// 不随每 2s 实时数值变化。按原始 item 引用缓存桶数组，避免每 tick
// 32 卡 × 最多 3 条序列全量重建桶（样本遍历+聚合）。
const bucketCache = new WeakMap<PingOverviewItem, Map<number, PingOverviewBucket[]>>();
function cachedBuckets(item: PingOverviewItem, count?: number): PingOverviewBucket[] {
  const key = count ?? -1;
  let byCount = bucketCache.get(item);
  if (!byCount) {
    byCount = new Map();
    bucketCache.set(item, byCount);
  }
  let buckets = byCount.get(key);
  if (!buckets) {
    buckets = buildPingBuckets(item, count);
    byCount.set(key, buckets);
  }
  return buckets;
}

export function useNodeCardModel(uuid: string, pingBucketCount?: number, live = true) {
  const { meta, metrics, trafficTrend } = useNodeCardSnapshots(uuid, live);
  const pingList = useNodePingOverviewList(uuid);
  const { showCardGroup, maskPriceIp } = useThemeSettings();
  // Doraemon 定制：价格打码跟随设置/页面开关同步。
  const [maskOn, setMaskOn] = useState(() => resolveMask(maskPriceIp, uuid));
  useEffect(() => { setMaskOn(resolveMask(maskPriceIp, uuid)); }, [maskPriceIp, uuid]);
  useEffect(() => onMaskChange(() => setMaskOn(resolveMask(maskPriceIp, uuid))), [maskPriceIp, uuid]);
  const now = useHourlyClock();
  const history = useNodeHistory(uuid);
  const ping = pingList[0] ?? EMPTY_PING;

  const metaModel = useMemo(() => {
    if (!meta) return null;
    const tags = parseTags(meta.tags);
    const group = showCardGroup ? meta.group : undefined;
    const subtitleParts = [group, meta.public_remark]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));
    const subtitleLabels = new Set(subtitleParts.map((part) => part.toLowerCase()));
    const compactFooterTags = tags.filter(
      (tag) => !subtitleLabels.has(tag.label.trim().toLowerCase()),
    );
    const fallbackFooterTags =
      tags.length > 0
        ? tags
        : group
          ? [{ label: group, color: "gray" }]
          : [];
    const osName = resolveOsInfo(meta.os).name;
    return {
      tags,
      footerTags: fallbackFooterTags,
      compactFooterTags,
      subtitle: joinDisplayParts(subtitleParts),
      // Doraemon 定制：首页卡片不显示系统型号行，不再拼 systemInfo；详情页直接读 meta。
      expire: formatExpireDays(meta.expired_at, now),
      expireColor: getExpireTextColor(meta.expired_at, now),
      renewalPrice: maskPrice(formatRenewalPrice(meta), maskOn),
      osName,
      loadBaseline: meta.cpu_cores > 0 ? meta.cpu_cores : 4,
    };
  }, [meta, now, showCardGroup, maskOn]);

  // 首页直接读取后台 Ping 任务的 clients。第一条是按 weight → id 选出的主任务；
  // 未配置任务时以稳定 EMPTY_PING 保持 hook/模型结构不变，但卡片不渲染延迟区域。
  //
  // 每一条都合并各自任务的内嵌 ping 实时数据:延迟/丢包每 2s 跟随 latestStatus 刷新,
  // 历史柱状图仍由 overview(~60s)提供。后端 WS 帧按 taskId 下发全量 map,所以副任务
  // 与主任务是同一档实时性,不存在"只有第一个是实时的"。
  const pingSeries = useMemo<NodePingSeries[]>(() => {
    // Doraemon 定制：候选任务可达 9 条（ICMP/TCP/TCPv6 三网），先合并
    // 实时数据，再按运营商选有有效样本的最多 3 条展示——不能 ICMP 的
    // 节点靠 TCP 任务出数，纯 IPv6 靠 TCPv6，全丢的保留一条空着。
    const candidates = pingList.map((item) => ({
      source: item,
      item: applyRealtimePing(item, metrics),
    }));
    // 无任何绑定任务时保留一条空壳序列，卡片解构 pingSeries[0] 不崩。
    const selectedItems =
      candidates.length > 0
        ? selectDisplayPingItems(candidates.map((c) => c.item))
        : [EMPTY_PING];
    const sourceByItem = new Map(candidates.map((c) => [c.item, c.source]));
    const selected = selectedItems.map((item) => ({
      item,
      source: sourceByItem.get(item) ?? item,
    }));

    // 绑了任务但后端那个任务没覆盖这个节点时只会拿到空壳，卡片上就是个「--ms」噪声标签。
    // 整条丢掉；判据见 hasPingSeriesData（是「没有数据」而不是「值为 0」）。
    const withData = selected.filter(({ item }) => hasPingSeriesData(item));
    // 全空时保留主任务：卡片仍要有 延迟/丢包 块可画（显示「无样本」），与单任务档一致。
    const visible = withData.length > 0 ? withData : selected.slice(0, 1);
    const multi = visible.length > 1;

    return visible.map(({ item, source }) => {
      const carrier = classifyPingCarrier(item.taskName, item.taskTarget);
      const buckets = cachedBuckets(source, pingBucketCount);
      // v1.0.5：窗口内无样本时后端可能给 loss=100，不能当真丢包显示，
      // 置空走「-- 无样本」；有样本全失败仍是真 100%。
      const hasSamples = buckets.some((bucket) => bucket.total > 0);
      const ping = hasSamples ? item : { ...item, loss: null };
      return {
        taskId: item.taskId,
        label: multi
          ? (carrier ? PING_CARRIER_LABELS[carrier] : (item.taskName ?? `任务 #${item.taskId ?? "-"}`))
          : "",
        ping,
        buckets,
        latencyColor: latencyTextColor(ping.lastValue),
        lossColor: lossTextColor(ping.loss),
      };
    });
  }, [pingList, metrics, pingBucketCount]);

  const resolvedPing = pingSeries[0]?.ping ?? EMPTY_PING;

  // Doraemon 定制：IPv4 被墙判定吃候选任务全量（pingList，未经三网选择
  // 裁剪），overview 近 1 小时窗口随首页 ping 刷新节奏更新，不新增请求。
  const ipv4Blocked = useMemo(
    () =>
      isIpv4Blocked({
        online: metrics?.online,
        ipv4: meta?.ipv4,
        ipv6: meta?.ipv6,
        items: pingList,
      }),
    [pingList, meta?.ipv4, meta?.ipv6, metrics?.online],
  );

  // ping 派生的颜色只在解析后的 ping 值变化时才变。
  const pingModel = useMemo(
    () => ({
      latencyColor: latencyTextColor(resolvedPing.lastValue),
      lossColor: lossTextColor(resolvedPing.loss),
      hasHomepagePingBinding: pingList.length > 0,
    }),
    [pingList.length, resolvedPing],
  );

  // 「需要关注」由 NodeGrid 统一判定后经 context 下发，卡片只读结果 —— 见 useNodeAttention。
  const attention = useAttention(uuid);

  // 浅比较缓存：避免每 tick 创建新的 { ...meta, ...metrics } 对象引用，
  // 让子组件在值未变时跳过 re-render。
  type NodeCombined = NodeInfo & NodeMetrics;
  // 连 key 列表一起缓存：每 tick 只需为新对象取一次 Object.keys。
  const nodeCacheRef = useRef<{ node: NodeCombined; keys: string[] } | undefined>(undefined);

  return useMemo(() => {
    if (!meta || !metrics || !metaModel) {
      nodeCacheRef.current = undefined;
      return {
        node: undefined,
        trafficTrend,
        ping,
        pingBuckets: pingSeries[0]?.buckets ?? [],
        pingSeries,
        attention,
        history,
        ipv4Blocked: false,
        offlineSince: null as string | null,
      };
    }

    const { loadBaseline } = metaModel;

    // 流量配额：按节点的 traffic_limit_type（与后端一致）把累计上/下行算成“已用”，
    // 在这里一次性算出剩余和使用占比，让两种卡片布局共用这套计算。
    const trafficUsage = resolveTrafficUsage(
      meta.traffic_limit_type,
      metrics.trafficUp,
      metrics.trafficDown,
      meta.traffic_limit,
    );
    const trafficUsedLabel = formatBytes(trafficUsage.used);
    // v1.0.64：不限量数值位写 ∞（“2.73 GB / ∞”），title/aria 写「无限流量」。
    const trafficLimitLabel = trafficUsage.unlimited ? UNLIMITED_TRAFFIC_SYMBOL : formatBytes(trafficUsage.limit);
    const trafficColor = trafficUsage.unlimited
      ? "var(--status-success)"
      : trafficUsageColor(trafficUsage.fraction);
    const traffic: TrafficDisplay = {
      fraction: trafficUsage.fraction,
      color: trafficColor,
      remainingLabel: trafficUsage.unlimited ? UNLIMITED_TRAFFIC_LABEL : formatBytes(trafficUsage.remaining),
      unlimited: trafficUsage.unlimited,
      detail: `${trafficUsedLabel} / ${trafficLimitLabel}`,
      typeLabel: trafficTypeLabel(meta.traffic_limit_type),
      // Doraemon 定制：口径标签供四视图卡片「流量」旁显示后台英文原始值，
      // 中文全称在 typeLabel 供 title/aria，无数据为空串。
      typeShortLabel: trafficTypeShortLabel(meta.traffic_limit_type),
    };

    // 浅比较：值未变则复用旧引用，避免子组件无谓 re-render。
    const candidate: NodeCombined = { ...meta, ...metrics };
    const nextKeys = Object.keys(candidate);
    const prev = nodeCacheRef.current;
    const same =
      prev !== undefined &&
      prev.keys.length === nextKeys.length &&
      nextKeys.every(
        (key) =>
          (prev.node as unknown as Record<string, unknown>)[key] ===
          (candidate as unknown as Record<string, unknown>)[key],
      );
    const node = same ? prev.node : candidate;
    nodeCacheRef.current = same ? prev : { node, keys: nextKeys };

    return {
      node,
      trafficTrend,
      ping: resolvedPing,
      pingBuckets: pingSeries[0]?.buckets ?? [],
      pingSeries,
      attention,
      history,
      ipv4Blocked,
      traffic,
      ...metaModel,
      ...pingModel,
      uptime: formatUptimeDays(metrics.uptime),
      loadFraction: Math.max(0, Math.min(1, metrics.load1 / loadBaseline)),
      upRate: formatByteRate(metrics.netUp),
      downRate: formatByteRate(metrics.netDown),
      isOnline: metrics.online === true,
      isOffline: metrics.online === false,
      lastSeen: metrics.online === false && metrics.updatedAt > 0
        ? formatRelativeTime(metrics.updatedAt)
        : null,
      // Doraemon 定制：离线蒙版上的绝对离线时间（北京时间带秒）；
      // 从未上线节点用 meta updated_at/created_at 兜底。
      offlineSince:
        metrics.online === false
          ? resolveOfflineSince(metrics.updatedAt, meta.updated_at, meta.created_at)
          : null,
    };
  }, [
    meta,
    metrics,
    metaModel,
    pingModel,
    ping,
    resolvedPing,
    pingSeries,
    attention,
    history,
    ipv4Blocked,
    trafficTrend,
  ]);
}
