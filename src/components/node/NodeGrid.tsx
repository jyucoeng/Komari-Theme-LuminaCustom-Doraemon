import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
// Doraemon 定制：总览卡右上角图标按指标映射表取（每卡各自对应图标）。
import { OVERVIEW_CARD_ICONS } from "@/components/node/metricIcons";
import { Flag } from "@/components/ui/Flag";
import { useAuth } from "@/hooks/useAuth";
import {
  useAllNodeMeta,
  useHomeNodeStructures,
  useHomeNodeSummaries,
  useNodeStoreStatus,
} from "@/hooks/useNode";
import {
  getNodeMetricsSnapshot,
  type HomeNodeStructure,
  type HomeNodeSummary,
} from "@/services/wsStore";
import type { NodeInfo, NodeMetrics } from "@/types/komari";
import { useHomepagePingOverview } from "@/hooks/usePingOverview";
import { usePublicConfig } from "@/hooks/usePublicConfig";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { usePreferences } from "@/hooks/usePreferences";
import { useViewMode } from "@/hooks/useViewMode";
// Doraemon 定制：总览数值整数去小数点、非整数 2 位，用总览专用格式化。
import {
  formatNumber,
  formatOverviewBytes,
  formatOverviewByteRate,
  formatOverviewByteRateLabel,
  getExpireDaysRemaining,
} from "@/utils/format";
import { formatRenewalPrice } from "@/utils/billing";
import { collectMatchingNodeUuids } from "@/utils/nodeIdentity";
import { speedRateColor } from "@/utils/metricTone";
import {
  getHomeGroupLabel,
  getHomeGroupOptionsWithCounts,
  getHomeRegionOptions,
  HOME_ALL_GROUP,
  HOME_ALL_REGION,
  sortHomeGroupOptionsWithCounts,
  type HomeGroupOption,
  type HomeRegionOption,
} from "@/utils/homeNodes";
import { getDisplayRegionCode } from "@/utils/geo";
import { useHomeSort } from "@/hooks/useHomeSort";
import { useHomeNodeOrder } from "@/hooks/useHomeNodeOrder";
import { useNodeFilter } from "@/hooks/useNodeFilter";
import { applyOfflinePosition, sortFieldNeedsLiveMetrics } from "@/utils/homeSort";
import { filterHomeNodes, filterNeedsLiveMetrics } from "@/utils/nodeFilter";
import { useLayoutTransition } from "@/hooks/useLayoutTransition";
import { AttentionProvider, useNodeAttention } from "@/hooks/useNodeAttention";
import { useHourlyClock } from "@/hooks/useClock";
import {
  preloadTodayTrafficStats,
  TodayTrafficTotalsProvider,
  useTodayTrafficStats,
  type TodayTrafficTotals,
} from "@/hooks/useTodayTrafficStats";
import { useVersion } from "@/hooks/useVersion";
import { HomeSortControl } from "./HomeSortControl";
import { NodeDataToolbar } from "./NodeDataToolbar";
import { NodeCardSkeleton } from "./NodeCardSkeleton";
import { resolveOverviewValueColor, type NodeViewMode } from "@/utils/themeSettings";

const NodeCard = lazy(() =>
  import("./NodeCard").then((module) => ({ default: module.NodeCard })),
);
const CompactNodeCard = lazy(() =>
  import("./CompactNodeCard").then((module) => ({ default: module.CompactNodeCard })),
);
const MiniNodeCard = lazy(() =>
  import("./MiniNodeCard").then((module) => ({ default: module.MiniNodeCard })),
);
const NodeListView = lazy(() =>
  import("./NodeListView").then((module) => ({ default: module.NodeListView })),
);
// v1.0.76 性能：世界地图轮廓数据约 611KB 源码，原先全在主包里阻塞首屏
// 下载与解析；拆成独立 chunk，地图阶段（阶段3）才需要，首屏不等它。
const loadWorldMapCard = () =>
  import("./WorldMapCard").then((module) => ({ default: module.WorldMapCard }));
const WorldMapCard = lazy(loadWorldMapCard);

// 卡片视图网格密度；列表档由独立组件布局。
const GRID_LAYOUT: Record<NodeViewMode, { className: string; minColumnWidth: number }> = {
  large: { className: "grid gap-4 xl:gap-5", minColumnWidth: 360 },
  compact: { className: "grid gap-3 xl:gap-4", minColumnWidth: 340 },
  mini: { className: "grid gap-3 xl:gap-3.5", minColumnWidth: 260 },
  // 占位以满足 Record 穷尽。
  list: { className: "", minColumnWidth: 0 },
};

type MiniGridStyle = CSSProperties & { "--mini-card-min-width": string };

// 标准 UUID 不含逗号，可安全拼成稳定签名。
const UUID_KEY_SEPARATOR = ",";

/** 结构态补齐 live 字段为 0：仅用于 default/name 排序与离线沉底，绝不喂给总览/异常判定。 */
function structureAsSortable(node: HomeNodeStructure): HomeNodeSummary {
  return {
    ...node,
    trafficUp: 0,
    trafficDown: 0,
    netUp: 0,
    netDown: 0,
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
  };
}

interface HomeOverview {
  totalNodes: number;
  onlineNodes: number;
  offlineNodes: number;
  trafficUp: number;
  trafficDown: number;
  netUp: number;
  netDown: number;
  // Doraemon 定制：7 天内到期节点数与最近到期者、免费/付费节点数（按可见节点 meta 算）。
  expiringCount: number;
  nearestExpiring: { name: string; days: number } | null;
  freeCount: number;
  paidCount: number;
  // Doraemon 定制 v1.0.50：候选总览参数（后台可选，默认关）。
  regionCount: number;
  groupCount: number;
  connectionsTcp: number;
  connectionsUdp: number;
  avgCpuPct: number;
  avgRamPct: number;
  avgDiskPct: number;
  ramUsed: number;
  ramTotal: number;
  diskUsed: number;
  diskTotal: number;
}

function formatCompactBytes(value: number): string {
  const [amount, unit = "B"] = formatOverviewBytes(value).split(" ");
  return `${amount}${unit[0]}`;
}

interface TopNodeEntry {
  uuid: string;
  name: string;
  value: number;
}

interface OverviewTopMetric {
  // 累计流量是历史量，离线节点同样计入；实时指标只看在线节点。
  onlineOnly: boolean;
  valueOf: (node: HomeNodeSummary) => number;
  format: (value: number) => string;
}

const OVERVIEW_TOP_METRICS = {
  bandwidth: {
    onlineOnly: true,
    valueOf: (node) => node.netUp + node.netDown,
    format: formatOverviewByteRateLabel,
  },
  traffic: {
    onlineOnly: false,
    valueOf: (node) => node.trafficUp + node.trafficDown,
    format: formatOverviewBytes,
  },
} as const satisfies Record<string, OverviewTopMetric>;

type OverviewTopMetricKey = keyof typeof OVERVIEW_TOP_METRICS;

// 单次遍历维护前三名，省掉整表 sort；只在悬停时调用。
function pickTopNodes(
  nodes: HomeNodeSummary[],
  nameByUuid: Map<string, string>,
  metric: OverviewTopMetric,
): TopNodeEntry[] {
  const top: TopNodeEntry[] = [];
  for (const node of nodes) {
    if (metric.onlineOnly && node.online !== true) continue;
    const value = metric.valueOf(node);
    if (top.length >= 3 && value <= top[2].value) continue;
    const at = top.findIndex((entry) => value > entry.value);
    top.splice(at === -1 ? top.length : at, 0, {
      uuid: node.uuid,
      name: nameByUuid.get(node.uuid) || node.uuid.slice(0, 8),
      value,
    });
    if (top.length > 3) top.pop();
  }
  return top;
}

type TopShareStyle = CSSProperties & { "--top-share": string };

// 名次由行序表达，无需再画一列 1/2/3；每行铺一条占比底纹（相对第一名），
// 让「第一名是碾压还是接近」一眼可见——这才是悬停这张卡想问的问题。
function OverviewTopTooltip({ metric, rows }: { metric: OverviewTopMetricKey; rows: TopNodeEntry[] }) {
  if (rows.length === 0) return null;
  const { format } = OVERVIEW_TOP_METRICS[metric];
  const peak = rows[0].value;
  return (
    <div className="overview-card-tooltip">
      <div className="overview-card-tooltip-title">TOP 3 节点</div>
      {rows.map((node) => {
        // 全为 0（如整批节点空闲）时不画底纹，避免三行都是空槽。
        const share = peak > 0 ? Math.max(4, (node.value / peak) * 100) : 0;
        const style: TopShareStyle = { "--top-share": `${share}%` };
        return (
          <div key={node.uuid} className="overview-card-tooltip-row">
            <span className="overview-card-tooltip-track" style={style}>
              <span className="overview-card-tooltip-name" title={node.name}>{node.name}</span>
            </span>
            <strong className="overview-card-tooltip-value tabular">{format(node.value)}</strong>
          </div>
        );
      })}
    </div>
  );
}

// Doraemon 定制：顶部四卡下方的资源汇总条已删除（原自定义 Body 隐藏段），四卡保留。

function TrafficBarsIcon({ size = 19 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden
    >
      <rect x="2" y="10" width="4" height="8" rx="1.2" fill="currentColor" />
      <rect x="8" y="5.5" width="4" height="12.5" rx="1.2" fill="currentColor" />
      <rect x="14" y="2" width="4" height="16" rx="1.2" fill="currentColor" />
    </svg>
  );
}

// Doraemon 定制：标题栏头像/口号/版本号读主题设置（后台「标题栏」分组），
// 设置缺失时 normalizeThemeSettings 已回落默认值，保持原样。
function BrandAvatarTitleSlogan({ siteName }: { siteName: string }) {
  const settings = useThemeSettings();
  const sloganStyle = { fontSize: settings.brandSloganFontSize };
  return (
    <>
      {settings.showBrandAvatar && (
        <img
          className="home-brand-avatar"
          src={settings.brandAvatarUrl}
          alt=""
          aria-hidden
          // Doraemon 定制 v1.0.4：头像高优先级立即加载；设置未到时
          // useThemeSettings 已回落默认小图（骨架屏同款），不空白；
          // 自定义图加载失败回落自带小图，不破图。
          loading="eager"
          fetchPriority="high"
          decoding="async"
          onError={(event) => {
            const img = event.currentTarget;
            if (!img.src.endsWith("/images/brand-avatar.webp")) {
              img.src = "/images/brand-avatar.webp";
            }
          }}
          style={{ width: settings.brandAvatarSize, height: settings.brandAvatarSize }}
        />
      )}
      <h1 className="home-brand-title" title={siteName}>
        {siteName}
      </h1>
      {settings.showBrandSlogan && settings.brandSlogan !== "" && (
        <span className="home-brand-slogan home-brand-slogan-full" style={sloganStyle}>
          {settings.brandSlogan}
        </span>
      )}
      {settings.showBrandSlogan && settings.brandSloganShort !== "" && (
        <span
          className="home-brand-slogan home-brand-slogan-short"
          style={sloganStyle}
          aria-hidden
        >
          {settings.brandSloganShort}
        </span>
      )}
    </>
  );
}

// 站点铭牌由 CSS 放进 AppShell 顶部留白，不占概览卡内容流。
function HomeBrand({ siteName }: { siteName: string }) {
  const { data: version } = useVersion();
  const { showBrandVersion } = useThemeSettings();
  return (
    <header className="home-brand" aria-label="站点名称">
      {/* 头像在站点名前、口号在后（窄屏短口号），继承标题颜色，均可配置。 */}
      <BrandAvatarTitleSlogan siteName={siteName} />
      {showBrandVersion && version?.version && (
        <span className="home-brand-version" title={`Komari ${version.version} (${version.hash.slice(0, 7)})`}>
          v{version.version}
        </span>
      )}
    </header>
  );
}

// Doraemon 定制 v1.0.75：首页首次挂载分阶段上屏（用户最终顺序）——
// 阶段1概览九卡，阶段2搜索栏+节点卡第一屏，阶段3右侧世界地图，
// 阶段4其余节点卡补齐。
// 每步双 requestAnimationFrame：等浏览器把上一阶段真正画出来再推进，
// 不是同帧条件渲染。只在数据就绪后跑一次，筛选/视图切换/实时更新不重演；
// 无地图时阶段2即终点。概览关闭时直接显示节点区。
type HomeRenderStage = 1 | 2 | 3 | 4;
function useHomeRenderStage(ready: boolean, hasOverview: boolean, hasWorldMap: boolean): HomeRenderStage {
  const [stage, setStage] = useState<HomeRenderStage>(1);
  const startedRef = useRef(false);
  const doneRef = useRef(false);
  useEffect(() => {
    if (!ready || startedRef.current) return;
    startedRef.current = true;
    if (!hasOverview) {
      setStage(2);
      const frames: number[] = [];
      frames.push(requestAnimationFrame(() => {
        frames.push(requestAnimationFrame(() => {
          doneRef.current = true;
          setStage(4);
        }));
      }));
      return () => {
        frames.forEach((id) => cancelAnimationFrame(id));
        if (!doneRef.current) startedRef.current = false;
      };
    }
    const frames: number[] = [];
    const afterPaint = (fn: () => void) => {
      frames.push(requestAnimationFrame(() => {
        frames.push(requestAnimationFrame(fn));
      }));
    };
    afterPaint(() => {
      setStage(2);
      // v1.0.76：节点第一屏上屏时预取地图 chunk，下载与渲染并行，
      // 到阶段3时多半已就绪，不再等一轮网络。
      if (hasWorldMap) void loadWorldMapCard();
      afterPaint(() => {
        if (hasWorldMap) setStage(3);
        afterPaint(() => {
          doneRef.current = true;
          setStage(4);
        });
      });
    });
    return () => {
      frames.forEach((id) => cancelAnimationFrame(id));
      // StrictMode 开发双挂载时允许重跑，正式完成过则不再分阶段。
      if (!doneRef.current) startedRef.current = false;
    };
    // 只认首次就绪那一刻的概览/地图开关，后续设置变化不重演分阶段。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return stage;
}

/** 总览卡独立订 live：父级 NodeGrid 在 default 排序时不必每 2s 跟着网速抖动重渲染。 */
function HomeOverviewLive({
  dense,
  onWarmTraffic,
  nameByUuid,
  visibleUuidSet,
  visibleMeta,
  selectedRegion,
  onSelectRegion,
  groupFilterKey,
  renderStage,
}: {
  dense: boolean;
  onWarmTraffic: () => void;
  nameByUuid: Map<string, string>;
  visibleUuidSet: Set<string>;
  visibleMeta: NodeInfo[];
  selectedRegion: string;
  onSelectRegion: (code: string) => void;
  // v1.0.31 第六轮：透传给地图，分组筛选时双击缩放不误重置分组。
  // v1.0.36 第十轮：传分组名，待定筛选期间切到另一分组也能取消。
  groupFilterKey: string;
  // v1.0.75 分阶段上屏：地图阶段3才挂载，此前等高占位。
  renderStage: HomeRenderStage;
}) {
  const nodes = useHomeNodeSummaries(true);
  const visibleNodes = useMemo(
    () => nodes.filter((node) => visibleUuidSet.has(node.uuid)),
    [nodes, visibleUuidSet],
  );
  const overview = useMemo<HomeOverview>(() => {
    let onlineNodes = 0;
    let offlineNodes = 0;
    let trafficUp = 0;
    let trafficDown = 0;
    let netUp = 0;
    let netDown = 0;
    let expiringCount = 0;
    let nearestExpiring: { name: string; days: number } | null = null;
    let freeCount = 0;
    let paidCount = 0;
    // Doraemon 定制：临期/免费按可见节点 meta 算，与卡片同一可见性规则。
    for (const meta of visibleMeta) {
      const days = getExpireDaysRemaining(meta.expired_at);
      if (days != null && days >= 0 && days <= 7) {
        expiringCount += 1;
        if (!nearestExpiring || days < nearestExpiring.days) {
          nearestExpiring = { name: meta.name?.trim() || meta.uuid, days };
        }
      }
      // 免费判定与价格胶囊一致（price -1 或 0 元长期）。
      if (formatRenewalPrice(meta) === "免费") freeCount += 1;
      else if (Number.isFinite(meta.price) && meta.price > 0) paidCount += 1;
    }
    // 候选参数聚合：地区/分组按可见节点去重；连接与资源只算在线节点，
    // 平均值为在线节点均值，总内存/总硬盘为在线节点容量合计。
    const regionSet = new Set<string>();
    const groupSet = new Set<string>();
    let connectionsTcp = 0;
    let connectionsUdp = 0;
    let cpuSum = 0;
    let ramPctSum = 0;
    let diskPctSum = 0;
    let ramUsed = 0;
    let ramTotal = 0;
    let diskUsed = 0;
    let diskTotal = 0;
    for (const node of visibleNodes) {
      if (node.online === true) onlineNodes += 1;
      else if (node.online === false) offlineNodes += 1;
      trafficUp += node.trafficUp;
      trafficDown += node.trafficDown;
      if (node.region?.trim()) regionSet.add(node.region.trim());
      if (node.group?.trim()) groupSet.add(node.group.trim());
      if (node.online === true) {
        netUp += node.netUp;
        netDown += node.netDown;
        connectionsTcp += node.connectionsTcp;
        connectionsUdp += node.connectionsUdp;
        cpuSum += node.cpuPct;
        ramPctSum += node.ramPct;
        diskPctSum += node.diskPct;
        ramUsed += node.ramUsed;
        ramTotal += node.ramTotal;
        diskUsed += node.diskUsed;
        diskTotal += node.diskTotal;
      }
    }
    return {
      totalNodes: visibleNodes.length,
      onlineNodes,
      offlineNodes,
      trafficUp,
      trafficDown,
      netUp,
      netDown,
      expiringCount,
      nearestExpiring,
      freeCount,
      paidCount,
      regionCount: regionSet.size,
      groupCount: groupSet.size,
      connectionsTcp,
      connectionsUdp,
      avgCpuPct: onlineNodes > 0 ? cpuSum / onlineNodes : 0,
      avgRamPct: onlineNodes > 0 ? ramPctSum / onlineNodes : 0,
      avgDiskPct: onlineNodes > 0 ? diskPctSum / onlineNodes : 0,
      ramUsed,
      ramTotal,
      diskUsed,
      diskTotal,
    };
  }, [visibleNodes, visibleMeta]);

  return (
    <HomeOverviewCards
      overview={overview}
      dense={dense}
      onWarmTraffic={onWarmTraffic}
      nodes={visibleNodes}
      nameByUuid={nameByUuid}
      selectedRegion={selectedRegion}
      onSelectRegion={onSelectRegion}
      groupFilterKey={groupFilterKey}
      renderStage={renderStage}
    />
  );
}

// Doraemon 定制 v1.0.40 性能：时钟独立成小组件每秒自刷，避免 HomeOverviewCards
// 每秒整区重渲染（九卡 JSX 重建 + 地图 props 比对）。视觉不变。
function OverviewClockCard({
  title,
  valueColor,
}: {
  title: string;
  valueColor?: string;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clockText = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const dateText = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} 星期${"日一二三四五六"[now.getDay()]}`;
  const TimeIcon = OVERVIEW_CARD_ICONS.time;
  return (
    <article className="overview-card" data-metric="time">
      <div className="overview-card-head">
        <span className="overview-card-label">{title}</span>
        <span className="overview-card-icon" aria-hidden><TimeIcon size={18} /></span>
      </div>
      <div className="overview-card-main">
        <p className="overview-card-value tabular" style={valueColor ? { color: valueColor } : undefined}>{clockText}</p>
      </div>
      <div className="overview-card-footer"><p className="overview-card-sub">{dateText}</p></div>
    </article>
  );
}

const HomeOverviewCards = memo(function HomeOverviewCards({
  overview,
  dense,
  onWarmTraffic,
  nodes,
  nameByUuid,
  selectedRegion,
  onSelectRegion,
  groupFilterKey,
  renderStage,
}: {
  overview: HomeOverview;
  dense: boolean;
  onWarmTraffic: () => void;
  nodes: HomeNodeSummary[];
  nameByUuid: Map<string, string>;
  selectedRegion: string;
  onSelectRegion: (code: string) => void;
  groupFilterKey: string;
  renderStage: HomeRenderStage;
}) {
  // Doraemon 定制：总览九卡每卡显隐、顺序一个排序框、数值一个共用颜色（主题设置「首页」）。
  const { overviewCards, overviewValueColor: overviewColorSetting, overviewOnlineValueColor: overviewOnlineValueColorSetting, showWorldMap } = useThemeSettings();
  // Doraemon 定制：深色下保存的浅色深字（如 #111827）自动提亮到近白，浅色原样。
  const { resolvedAppearance } = usePreferences();
  // 九卡共用一个数值颜色（空 = 保持当前样子，带宽随速率变色）。
  const overviewValueColor = resolveOverviewValueColor(
    overviewColorSetting,
    resolvedAppearance,
  );
  // v1.0.71：在线节点数字颜色绑 online 卡（data-metric/key），不按概览位置；
  // 设置可调默认深绿，深色过暗自动提亮。
  const overviewOnlineValueColor = resolveOverviewValueColor(
    overviewOnlineValueColorSetting,
    resolvedAppearance,
  );
  const [trafficValue, trafficUnit] = formatOverviewBytes(
    overview.trafficUp + overview.trafficDown,
  ).split(" ");
  const rate = formatOverviewByteRate(overview.netUp + overview.netDown);
  const onlinePct =
    overview.totalNodes > 0 ? (overview.onlineNodes / overview.totalNodes) * 100 : 0;
  const offlinePct =
    overview.totalNodes > 0 ? (overview.offlineNodes / overview.totalNodes) * 100 : 0;
  // Doraemon 定制 v1.0.26：数值 2 位小数后副行变长，同单位时单位只写一次
  // （↑102.04 · ↓318.53 MB/s），避免窄卡省略号截断；title 仍是完整写法。
  const upRate = formatOverviewByteRate(overview.netUp);
  const downRate = formatOverviewByteRate(overview.netDown);
  const bandwidthDetailLabel =
    upRate.unit === downRate.unit
      ? `↑${upRate.value} · ↓${downRate.value} ${downRate.unit}`
      : `↑${upRate.value} ${upRate.unit} · ↓${downRate.value} ${downRate.unit}`;
  const bandwidthDetailTitle = `↑ ${formatOverviewByteRateLabel(overview.netUp)} · ↓ ${formatOverviewByteRateLabel(overview.netDown)}`;
  const bandwidthCompactLabel = `↑${formatCompactBytes(overview.netUp)} ↓${formatCompactBytes(overview.netDown)}`;

  // TOP 3 只在悬停那张卡片时才算：nodes 每个 WS tick 都会换引用，
  // 无条件计算三份榜单等于每 2s 白跑三趟全表。
  const [hoveredCard, setHoveredCard] = useState<OverviewTopMetricKey | null>(null);
  const topNodes = useMemo(
    () => (hoveredCard ? pickTopNodes(nodes, nameByUuid, OVERVIEW_TOP_METRICS[hoveredCard]) : []),
    [hoveredCard, nodes, nameByUuid],
  );

  // Doraemon 定制：9 小卡里数值型卡共用同一骨架（标题/图标/数值/副行），
  // 显隐、顺序、标题读 overviewCards 设置，数值颜色九卡共用。
  const simpleCard = (
    key:
      | "trafficUp" | "trafficDown" | "expiring" | "freeNodes" | "paidNodes"
      | "offline" | "regions" | "groups" | "connections"
      | "avgCpu" | "avgRam" | "avgDisk" | "totalRam" | "totalDisk"
      | "bandwidthUp" | "bandwidthDown",
    value: string,
    unit: string,
    sub?: string,
  ) => {
    const CardIcon = OVERVIEW_CARD_ICONS[key];
    return (
    <article className="overview-card" data-metric={key}>
      <div className="overview-card-head">
        <span className="overview-card-label">{overviewCards[key].title}</span>
        <span className="overview-card-icon" aria-hidden><CardIcon size={18} /></span>
      </div>
      <div className="overview-card-main">
        <p className="overview-card-value" style={overviewValueColor ? { color: overviewValueColor } : undefined}>
          <AnimatedValue text={value} />
          {unit ? <span className="overview-card-unit">{unit}</span> : null}
        </p>
      </div>
      {sub ? <div className="overview-card-footer"><p className="overview-card-sub">{sub}</p></div> : null}
    </article>
    );
  };
  const [upValue, upUnit] = formatOverviewBytes(overview.trafficUp).split(" ");
  const [downValue, downUnit] = formatOverviewBytes(overview.trafficDown).split(" ");

  const OnlineIcon = OVERVIEW_CARD_ICONS.online;
  const TrafficIcon = OVERVIEW_CARD_ICONS.traffic;
  const cards = {
    time: <OverviewClockCard title={overviewCards.time.title} valueColor={overviewValueColor} />,
    online: (
      <article className="overview-card" data-metric="online">
        <div className="overview-card-head">
          <span className="overview-card-label">{overviewCards.online.title}</span>
          <span className="overview-card-icon" aria-hidden><OnlineIcon size={18} /></span>
        </div>
        <div className="overview-card-main">
          <p className="overview-card-value" style={{ color: overviewOnlineValueColor }}>
            <AnimatedValue text={String(overview.onlineNodes)} />
            {/* v1.0.72：只有主数字带深绿，「/ 总数」保持原副色（--text-secondary），不跟随主色。 */}
            <span className="overview-card-unit">/ {overview.totalNodes}</span>
          </p>
        </div>
        {overview.totalNodes >= 5 && overview.totalNodes <= 10 ? (
          // 节点数 5–10 时改用块状:每台一格,在线格在左、离线格在右、未知格居中,
          // 与条状的「左绿右红」完全同步。颜色复用同一组 token,避免该红却绿。
          <div className="overview-blocks" role="presentation">
            {Array.from({ length: overview.totalNodes }, (_, i) => {
              const cls =
                i < overview.onlineNodes
                  ? "overview-block is-online"
                  : i >= overview.totalNodes - overview.offlineNodes
                    ? "overview-block is-offline"
                    : "overview-block";
              return <span key={i} className={cls} />;
            })}
          </div>
        ) : (
          <div className="overview-bar" role="presentation">
            <span className="overview-bar-online" style={{ width: `${onlinePct}%` }} />
            <span className="overview-bar-offline" style={{ width: `${offlinePct}%` }} />
          </div>
        )}
      </article>

    ),
    bandwidth: (
      <article
        className="overview-card"
        data-metric="bandwidth"
        onPointerEnter={() => setHoveredCard("bandwidth")}
        onPointerLeave={() => setHoveredCard(null)}
      >
        <div className="overview-card-head">
          <span className="overview-card-label">{overviewCards.bandwidth.title}</span>
          {/* Doraemon 定制：今日流量图标只移到九宫格第一行最后一列（实时带宽卡）右上角，
              不带字、不加边框，图标用实时带宽橙色；累计流量卡不再放。 */}
          <Link
            to="/traffic"
            className="overview-card-action"
            style={{ color: overviewValueColor || "#f97316" }}
            aria-label="打开今日流量统计页"
            data-tooltip="今日流量统计"
            onPointerEnter={onWarmTraffic}
            onFocus={onWarmTraffic}
          >
            <TrafficBarsIcon size={18} />
          </Link>
        </div>
        <div className="overview-card-main">
          <p
            className="overview-card-value"
            style={{ color: overviewValueColor || speedRateColor(rate.unit) }}
          >
            <AnimatedValue text={rate.value} />
            <span className="overview-card-unit">{rate.unit}</span>
          </p>
        </div>
        <div className="overview-card-footer">
          <p className="overview-card-sub" title={bandwidthDetailTitle}>
            <span className="overview-card-sub-full">{bandwidthDetailLabel}</span>
            <span className="overview-card-sub-compact">{bandwidthCompactLabel}</span>
          </p>
        </div>
        {hoveredCard === "bandwidth" && <OverviewTopTooltip metric="bandwidth" rows={topNodes} />}
      </article>

    ),
    traffic: (
      <article
        className="overview-card"
        data-metric="traffic"
        onPointerEnter={() => setHoveredCard("traffic")}
        onPointerLeave={() => setHoveredCard(null)}
      >
        <div className="overview-card-head">
          <span className="overview-card-label">{overviewCards.traffic.title}</span>
          {/* Doraemon 定制：九张总览卡右上角统一带图标，累计流量补数据库图标。 */}
          <span className="overview-card-icon" aria-hidden><TrafficIcon size={18} /></span>
        </div>
        <div className="overview-card-main">
          <p className="overview-card-value" style={overviewValueColor ? { color: overviewValueColor } : undefined}>
            <AnimatedValue text={trafficValue} />
            <span className="overview-card-unit">{trafficUnit}</span>
          </p>
        </div>
        {/* Doraemon 定制：第二行累计/上传/下载去掉第三行小字描述，只留标题和数值。 */}
        {hoveredCard === "traffic" && <OverviewTopTooltip metric="traffic" rows={topNodes} />}
      </article>
    ),
    trafficUp: simpleCard("trafficUp", upValue, upUnit),
    trafficDown: simpleCard("trafficDown", downValue, downUnit),
    // Doraemon 定制：第三行 临期节点/免费节点/付费节点（免费与付费拆两卡）。
    // 临期副行最近到期节点+天数，无临期显示暂无；免费/付费副行占总数百分比。
    expiring: simpleCard(
      "expiring",
      String(overview.expiringCount),
      "台",
      overview.nearestExpiring
        ? `${overview.nearestExpiring.name} · ${overview.nearestExpiring.days === 0 ? "今天到期" : `${overview.nearestExpiring.days} 天`}`
        : "7 天内暂无到期",
    ),
    freeNodes: simpleCard(
      "freeNodes",
      String(overview.freeCount),
      // Doraemon 定制：免费/付费数字加单位「台」，电脑手机都这样，不再显示 /总数。
      "台",
      overview.totalNodes > 0
        ? `占总数 ${formatNumber(((overview.freeCount / overview.totalNodes) * 100))}%`
        : "占总数 —",
    ),
    paidNodes: simpleCard(
      "paidNodes",
      String(overview.paidCount),
      "台",
      overview.totalNodes > 0
        ? `占总数 ${formatNumber(((overview.paidCount / overview.totalNodes) * 100))}%`
        : "占总数 —",
    ),
    // Doraemon 定制 v1.0.50：候选参数卡（后台开关默认关，数值 2 位小数口径不变）。
    offline: simpleCard(
      "offline",
      String(overview.offlineNodes),
      "台",
      overview.totalNodes > 0
        ? `占总数 ${formatNumber(((overview.offlineNodes / overview.totalNodes) * 100))}%`
        : "占总数 —",
    ),
    regions: simpleCard("regions", String(overview.regionCount), "个", `共 ${overview.totalNodes} 台节点`),
    groups: simpleCard("groups", String(overview.groupCount), "个", `共 ${overview.totalNodes} 台节点`),
    connections: simpleCard(
      "connections",
      String(overview.connectionsTcp + overview.connectionsUdp),
      "",
      `TCP ${overview.connectionsTcp} · UDP ${overview.connectionsUdp}`,
    ),
    avgCpu: simpleCard("avgCpu", formatNumber(overview.avgCpuPct), "%", `${overview.onlineNodes} 台在线均值`),
    avgRam: simpleCard("avgRam", formatNumber(overview.avgRamPct), "%", `${overview.onlineNodes} 台在线均值`),
    avgDisk: simpleCard("avgDisk", formatNumber(overview.avgDiskPct), "%", `${overview.onlineNodes} 台在线均值`),
    totalRam: simpleCard(
      "totalRam",
      formatOverviewBytes(overview.ramTotal).split(" ")[0],
      formatOverviewBytes(overview.ramTotal).split(" ")[1] ?? "",
      `已用 ${formatOverviewBytes(overview.ramUsed)}`,
    ),
    totalDisk: simpleCard(
      "totalDisk",
      formatOverviewBytes(overview.diskTotal).split(" ")[0],
      formatOverviewBytes(overview.diskTotal).split(" ")[1] ?? "",
      `已用 ${formatOverviewBytes(overview.diskUsed)}`,
    ),
    bandwidthUp: simpleCard("bandwidthUp", upRate.value, upRate.unit, "在线节点合计"),
    bandwidthDown: simpleCard("bandwidthDown", downRate.value, downRate.unit, "在线节点合计"),
  };
  const sortedCards = (Object.keys(cards) as Array<keyof typeof cards>)
    .filter((key) => overviewCards[key].show)
    .sort((a, b) => overviewCards[a].order - overviewCards[b].order);
  // Doraemon 定制：有地图左半 3×3 显示全部指定指标；无地图按指定个数弹性平铺
  // （4 个一行、8 个 4×2），指定 9 个时去掉最后一个显示 8 个。
  // 有地图左半 3×3 最多 9 张、无地图最多 8 张：候选卡打开后靠顺序框抢位，
  // 超出张数的按顺序截断（后台帮助里写明）。
  const visibleCards = sortedCards.slice(0, showWorldMap ? 9 : 8);
  if (visibleCards.length === 0 && !showWorldMap) return null;

  return (
    <>
      {/* Doraemon 定制：总览区左半 3 行 3 列共 9 小卡铺满、右半世界地图；
          地图隐藏时总览卡变大、按指定个数弹性平铺（最多 8 张）。 */}
      <section className={`home-overview${dense ? " is-dense" : ""}${showWorldMap ? " has-world-map" : ""}`} aria-label="首页总览">
        <div className="overview-cards-grid" data-count={visibleCards.length}>
          {visibleCards.map((key) => (
            <div key={key} className="overview-card-slot">
              {cards[key]}
            </div>
          ))}
        </div>
        {showWorldMap && (renderStage >= 3 ? (
          // v1.0.76：地图 chunk 下载期间继续显示等高占位，不跳动。
          <Suspense fallback={(
            <article className="overview-card world-map-card home-stage-map-placeholder" aria-hidden>
              <div className="home-stage-map-placeholder-head" />
              <div className="world-map-svg home-stage-map-placeholder-body" />
            </article>
          )}>
            <WorldMapCard nodes={nodes} selectedRegion={selectedRegion} onSelectRegion={onSelectRegion} groupFilterKey={groupFilterKey} />
          </Suspense>
        ) : (
          // v1.0.75：地图在节点卡第一屏之后上屏，占位与地图卡同格同宽高比。
          <article className="overview-card world-map-card home-stage-map-placeholder" aria-hidden>
            <div className="home-stage-map-placeholder-head" />
            <div className="world-map-svg home-stage-map-placeholder-body" />
          </article>
        ))}
      </section>
      {/* Doraemon 定制：顶部四卡下方的汇总条隐藏（原自定义 Body CSS 隐藏段），
          四卡保留不动。 */}
    </>
  );
}, (prev, next) => {
  // v1.0.45 性能：总览九卡按显示值比较——聚合原始值每 tick 变，但
  // 显示文本（2 位小数格式化后）不变时整区跳过重渲染；地图自带 memo。
  // hover TOP3 用最近一次渲染的 nodes，带宽显示值变了就会重渲染刷新。
  const a = prev.overview, b = next.overview;
  return prev.dense === next.dense && prev.renderStage === next.renderStage &&
    prev.selectedRegion === next.selectedRegion &&
    prev.groupFilterKey === next.groupFilterKey &&
    prev.onSelectRegion === next.onSelectRegion &&
    prev.onWarmTraffic === next.onWarmTraffic && prev.nameByUuid === next.nameByUuid &&
    a.totalNodes === b.totalNodes && a.onlineNodes === b.onlineNodes &&
    a.offlineNodes === b.offlineNodes &&
    a.expiringCount === b.expiringCount && a.freeCount === b.freeCount &&
    a.paidCount === b.paidCount &&
    a.regionCount === b.regionCount && a.groupCount === b.groupCount &&
    a.connectionsTcp === b.connectionsTcp && a.connectionsUdp === b.connectionsUdp &&
    formatNumber(a.avgCpuPct) === formatNumber(b.avgCpuPct) &&
    formatNumber(a.avgRamPct) === formatNumber(b.avgRamPct) &&
    formatNumber(a.avgDiskPct) === formatNumber(b.avgDiskPct) &&
    formatOverviewBytes(a.ramTotal) === formatOverviewBytes(b.ramTotal) &&
    formatOverviewBytes(a.ramUsed) === formatOverviewBytes(b.ramUsed) &&
    formatOverviewBytes(a.diskTotal) === formatOverviewBytes(b.diskTotal) &&
    formatOverviewBytes(a.diskUsed) === formatOverviewBytes(b.diskUsed) &&
    (a.nearestExpiring?.name ?? "") === (b.nearestExpiring?.name ?? "") &&
    (a.nearestExpiring?.days ?? -1) === (b.nearestExpiring?.days ?? -1) &&
    formatOverviewBytes(a.trafficUp + a.trafficDown) === formatOverviewBytes(b.trafficUp + b.trafficDown) &&
    formatOverviewBytes(a.trafficUp) === formatOverviewBytes(b.trafficUp) &&
    formatOverviewBytes(a.trafficDown) === formatOverviewBytes(b.trafficDown) &&
    formatOverviewByteRateLabel(a.netUp + a.netDown) === formatOverviewByteRateLabel(b.netUp + b.netDown) &&
    formatOverviewByteRateLabel(a.netUp) === formatOverviewByteRateLabel(b.netUp) &&
    formatOverviewByteRateLabel(a.netDown) === formatOverviewByteRateLabel(b.netDown);
});

// Doraemon 定制 v1.0.6：双向滚动按钮——在顶部时箭头朝下点到最底，
/// 滚下去后箭头朝上点回顶部；图标随滚动位置切换，右下角避开底部 IP 浮条。
/// 页面不可滚动（内容不满一屏）时不显示。
/// v1.0.10 根源修复：按钮原在路由容器内，路由进入动画 fill both 保留
/// transform: translateY(0)，祖先成为 fixed 的包含块，按钮被锚到整页
/// 容器底部（bottom 相对页高而非视口）所以线上看不见。改 Portal 直挂
/// body 绕开一切祖先 transform/filter；滚动目标用 document.scrollingElement
/// （真正的滚动容器）并同步 window 兜底，点击必达顶/底。
function BackToTopButton() {
  const [atTop, setAtTop] = useState(true);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    // v1.0.40 性能：scroll/RO 高频触发，rAF 合并且只在状态翻转时 setState，
    // 避免滚动中反复读 scrollHeight 强制布局。
    let frame: number | null = null;
    let lastScrollable = false;
    let lastAtTop = true;
    const measure = () => {
      frame = null;
      const scroller = document.scrollingElement ?? document.documentElement;
      const max = scroller.scrollHeight - window.innerHeight;
      const nextScrollable = max > window.innerHeight * 0.5;
      const nextAtTop = scroller.scrollTop < window.innerHeight * 0.5;
      if (nextScrollable !== lastScrollable) {
        lastScrollable = nextScrollable;
        setScrollable(nextScrollable);
      }
      if (nextAtTop !== lastAtTop) {
        lastAtTop = nextAtTop;
        setAtTop(nextAtTop);
      }
    };
    const onScroll = () => {
      if (frame == null) frame = requestAnimationFrame(measure);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll);
    // 内容高度异步长高（卡片/地图渲染、切视图）时也要重判可滚动，
    // 否则首帧不满一屏就一直不显示，要等用户先滚一下才出现。
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onScroll);
    ro?.observe(document.documentElement);
    ro?.observe(document.body);
    return () => {
      if (frame != null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      ro?.disconnect();
    };
  }, []);
  if (!scrollable) return null;
  return createPortal(
    <button
      type="button"
      className="back-to-top-btn"
      data-direction={atTop ? "down" : "up"}
      aria-label={atTop ? "滚到底部" : "回到顶部"}
      title={atTop ? "滚到底部" : "回到顶部"}
      onClick={() => {
        const scroller = document.scrollingElement ?? document.documentElement;
        const top = atTop ? scroller.scrollHeight : 0;
        scroller.scrollTo({ top, behavior: "smooth" });
        window.scrollTo({ top, behavior: "smooth" });
      }}
    >
      <span className="back-to-top-arrow" aria-hidden>{atTop ? "↓" : "↑"}</span>
    </button>,
    document.body,
  );
}

function GroupTabs({
  groups,
  totalCount,
  selectedGroup,
  onSelectGroup,
}: {
  groups: HomeGroupOption[];
  totalCount: number;
  selectedGroup: string;
  onSelectGroup: (group: string) => void;
}) {
  // Doraemon 定制：分组条放不下时横滚，选中 tab 若被截在边缘外，
  // 只滚容器本身把它完整带进来（不用 scrollIntoView，避免整页跟着跳）。
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = tabsRef.current;
    const active = container?.querySelector<HTMLElement>('[data-active="true"]');
    if (!container || !active) return;
    const left = active.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < container.scrollLeft) {
      container.scrollTo({ left: left - 5, behavior: "smooth" });
    } else if (right > container.scrollLeft + container.clientWidth) {
      container.scrollTo({ left: right - container.clientWidth + 5, behavior: "smooth" });
    }
  }, [selectedGroup]);
  return (
    <div ref={tabsRef} className="home-group-tabs" role="group" aria-label="节点分组">
      {/* Doraemon 定制：分组胶囊加数字计数与地区统一，「全部」计全部可见节点。 */}
      <button
        type="button"
        aria-pressed={selectedGroup === HOME_ALL_GROUP}
        aria-label={`全部 ${totalCount} 个节点`}
        data-active={selectedGroup === HOME_ALL_GROUP ? "true" : "false"}
        onClick={() => onSelectGroup(HOME_ALL_GROUP)}
      >
        <span className="home-group-tab-label">全部</span>
        <span className="home-group-tab-count">{totalCount}</span>
      </button>
      {groups.map(({ label: group, count }) => (
        <button
          key={group}
          type="button"
          aria-pressed={selectedGroup === group}
          aria-label={`${group} ${count} 个节点`}
          data-active={selectedGroup === group ? "true" : "false"}
          onClick={() => onSelectGroup(group)}
          title={group}
        >
          <span className="home-group-tab-label">{group}</span>
          <span className="home-group-tab-count">{count}</span>
        </button>
      ))}
    </div>
  );
}

// 地区筛选栏:按国旗聚合节点,点击某地区只看该地区;再点一次(或点已选中项)回到全部。
// 与分组栏是两条独立筛选,可叠加(先分组、后地区)。
// Doraemon 定制：国家栏首位加「全部」筛选（与分组栏「全部」统一，带计数），
// 未选国家时「全部」选中（蓝色选中态同其它胶囊），点它清除国家筛选；
// 计数为当前分组内节点数（地区选项在分组筛选后统计，全部也跟分组走）。
function RegionTabs({
  regions,
  totalCount,
  selectedRegion,
  onSelectRegion,
}: {
  regions: HomeRegionOption[];
  totalCount: number;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}) {
  const allActive = selectedRegion === HOME_ALL_REGION;
  return (
    <section className="home-region-bar" aria-label="地区筛选">
      <div className="home-region-chips" role="group">
        <button
          type="button"
          className="home-region-chip"
          data-active={allActive ? "true" : "false"}
          aria-pressed={allActive}
          aria-label={`全部 ${totalCount} 个节点`}
          onClick={() => onSelectRegion(HOME_ALL_REGION)}
          title="全部"
        >
          <span className="home-region-chip-code">全部</span>
          <span className="home-region-chip-count">{totalCount}</span>
        </button>
        {regions.map(({ code, count }) => {
          const active = selectedRegion === code;
          return (
            <button
              key={code}
              type="button"
              className="home-region-chip"
              data-active={active ? "true" : "false"}
              aria-pressed={active}
              onClick={() => onSelectRegion(active ? HOME_ALL_REGION : code)}
              title={code}
            >
              <Flag region={code} size={14} />
              <span className="home-region-chip-code">{code}</span>
              <span className="home-region-chip-count">{count}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function HomeLoadingSkeleton({ siteName }: { siteName: string }) {
  return (
    <div aria-busy="true" aria-label="正在加载节点">
      <header className="home-brand" aria-hidden>
        <BrandAvatarTitleSlogan siteName={siteName} />
      </header>
      <div
        className="grid gap-4 xl:gap-5"
        style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))" }}
        aria-hidden
      >
        {Array.from({ length: 6 }, (_, index) => (
          <NodeCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

// Doraemon 定制 v1.0.40 性能：屏外卡冻结实时订阅。32 张卡每 2s 全量重渲染
// 是长任务主源之一；离视口 800px 外的卡暂停 metrics 订阅、保留最后快照，
// 滚近再恢复（rootMargin 预热，滚到时已是最新数据）。共享一个 IO。
type LiveListener = (live: boolean) => void;
const liveListeners = new Map<Element, LiveListener>();
let sharedLiveObserver: IntersectionObserver | null = null;
function subscribeCardLive(element: HTMLElement, listener: LiveListener) {
  if (typeof IntersectionObserver === "undefined") {
    listener(true);
    return () => undefined;
  }
  sharedLiveObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) liveListeners.get(entry.target)?.(entry.isIntersecting);
    },
    { rootMargin: "300px 0px" },
  );
  liveListeners.set(element, listener);
  sharedLiveObserver.observe(element);
  return () => {
    liveListeners.delete(element);
    sharedLiveObserver?.unobserve(element);
  };
}

// Doraemon 定制：卡片「本日」流量合计的数据源——独立组件订阅今日统计批量查询
// （uuid 集合与 preload 相同，命中同一缓存），NodeGrid 本身不因查询状态重渲染；
// map 只随 data 变化重建，卡片 context 更新节奏 = 数据刷新节奏（默认 5 分钟）。
function TodayTrafficTotalsScope({
  uuids,
  enabled,
  children,
}: {
  uuids: string[];
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [now] = useState(() => Date.now());
  const query = useTodayTrafficStats(enabled ? uuids : [], now);
  const totals = useMemo<TodayTrafficTotals>(() => {
    const map: TodayTrafficTotals = new Map();
    for (const row of query.data?.rows ?? []) {
      map.set(row.uuid, row.hasSamples ? row.trafficUp + row.trafficDown : null);
    }
    return map;
  }, [query.data]);
  return <TodayTrafficTotalsProvider value={totals}>{children}</TodayTrafficTotalsProvider>;
}

const CardSlot = memo(function CardSlot({
  uuid,
  Card,
}: {
  uuid: string;
  Card: ComponentType<{ uuid: string; live?: boolean }>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(true);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return subscribeCardLive(element, setLive);
  }, []);
  return (
    <div ref={ref} className="min-w-0" data-flip-id={uuid}>
      <Suspense fallback={<NodeCardSkeleton />}>
        <Card uuid={uuid} live={live} />
      </Suspense>
    </div>
  );
});

export function NodeGrid() {
  const queryClient = useQueryClient();
  // 结构态：分组/地区/权重/在线。网速抖动不推这里。
  const structures = useHomeNodeStructures();
  const allMeta = useAllNodeMeta();
  const {
    hydrated: storeHydrated,
    nodeInfoError,
    failureStreak,
  } = useNodeStoreStatus();
  // 与悬浮控件一致：连续失败 ≥2 视为整站实时通道异常，不是单节点离线。
  const showSiteSyncBanner = failureStreak >= 2;
  const { data: me } = useAuth();
  const { data: publicConfig } = usePublicConfig();
  const siteName = publicConfig?.sitename?.trim() || "节点概览";
  const themeSettings = useThemeSettings();
  // 到期天数按天变化，用小时钟即可；CPU/内存等每帧数据由 sortedNodes 的引用变化驱动重算。
  const attentionClock = useHourlyClock();
  const { mode } = useViewMode();
  const sort = useHomeSort();
  const filterState = useNodeFilter();
  // enableHomeSort 或列表视图或用户主动点击表头/排序栏时均允许自定义排序。
  const sortEnabled =
    (themeSettings.isReady && themeSettings.enableHomeSort) ||
    mode === "list" ||
    sort.hasOverride;
  const sortField = sortEnabled ? sort.field : themeSettings.homeSortField;
  const sortDirection = sortEnabled ? sort.direction : themeSettings.homeSortDirection;
  const [selectedGroup, setSelectedGroup] = useState(HOME_ALL_GROUP);
  const [selectedRegion, setSelectedRegion] = useState(HOME_ALL_REGION);
  // Doraemon 定制 v1.0.30 追加：地图是全量分布（不随分组筛选），点国家
  // 时同步把分组切回全部——此前分组里没有该国节点时选中立刻被下方 effect
  // 清掉，点地图毫无反应；取消选中（全部）不动分组。
  const handleMapSelectRegion = useCallback((code: string) => {
    if (code !== HOME_ALL_REGION) setSelectedGroup(HOME_ALL_GROUP);
    setSelectedRegion(code);
  }, []);
  const attentionEnabled = themeSettings.isReady && themeSettings.enableAttentionSort;
  // 实时排序 / 实时字段筛选 / 异常置顶需要 live 字段；总览拆到 HomeOverviewLive 自己订。
  const needsLiveOrder =
    sortFieldNeedsLiveMetrics(sortField) ||
    filterNeedsLiveMetrics(filterState.filter) ||
    attentionEnabled;
  const liveNodes = useHomeNodeSummaries(needsLiveOrder);

  // 摘要不含名称，先从完整 meta 解析主题隐藏列表，再统一过滤各类数据。
  const hiddenUuids = useMemo(
    () => collectMatchingNodeUuids(allMeta, themeSettings.hiddenNodes),
    [allMeta, themeSettings.hiddenNodes],
  );
  const visibleStructures = useMemo(
    () =>
      structures.filter(
        (node) => (me?.logged_in === true || !node.hidden) && !hiddenUuids.has(node.uuid),
      ),
    [me?.logged_in, structures, hiddenUuids],
  );
  const visibleUuidSet = useMemo(
    () => new Set(visibleStructures.map((node) => node.uuid)),
    [visibleStructures],
  );
  // 资产统计与卡片使用同一可见性规则，避免泄露隐藏节点信息。
  const visibleMeta = useMemo(
    () =>
      allMeta.filter(
        (node) => (me?.logged_in === true || !node.hidden) && !hiddenUuids.has(node.uuid),
      ),
    [allMeta, me?.logged_in, hiddenUuids],
  );
  const metaByUuid = useMemo(() => {
    const map = new Map<string, NodeInfo>();
    for (const node of visibleMeta) map.set(node.uuid, node);
    return map;
  }, [visibleMeta]);
  const trafficUuids = useMemo(
    () => visibleMeta.map((node) => node.uuid),
    [visibleMeta],
  );
  const warmTrafficPage = useCallback(() => {
    void preloadTodayTrafficStats(queryClient, trafficUuids, Date.now());
  }, [queryClient, trafficUuids]);
  // 「名称」排序需要展示名(摘要无 name),从 meta 注入。
  const nameByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of visibleMeta) map.set(node.uuid, node.name?.trim() || node.uuid);
    return map;
  }, [visibleMeta]);
  const showHomeOverview = themeSettings.isReady && themeSettings.showHomeOverview;
  // v1.0.75 分阶段上屏：1概览 → 2节点卡第一屏 → 3地图 → 4其余节点卡。
  const renderStage = useHomeRenderStage(
    themeSettings.isReady && storeHydrated,
    showHomeOverview,
    showHomeOverview && themeSettings.showWorldMap,
  );
  const hasNodes = visibleMeta.length > 0;

  useEffect(() => {
    if (!showHomeOverview || !hasNodes) return;

    // 今日页体积很小，首页稳定后尽早预取数据，让点击入口时直接命中查询缓存。
    const handle = window.setTimeout(warmTrafficPage, 250);
    return () => window.clearTimeout(handle);
  }, [hasNodes, showHomeOverview, warmTrafficPage]);

  // Doraemon 定制：分组选项带计数（与地区胶囊统一），排序仍按配置顺序。
  const groupOptions = useMemo(
    () =>
      sortHomeGroupOptionsWithCounts(
        getHomeGroupOptionsWithCounts(visibleStructures),
        themeSettings.isReady ? themeSettings.homeGroupOrder : [],
      ),
    [visibleStructures, themeSettings.homeGroupOrder, themeSettings.isReady],
  );
  const groupFilteredStructures = useMemo(
    () =>
      selectedGroup === HOME_ALL_GROUP
        ? visibleStructures
        : visibleStructures.filter((node) => getHomeGroupLabel(node.group) === selectedGroup),
    [visibleStructures, selectedGroup],
  );
  // 地区选项在分组筛选之后统计,让国旗计数反映当前分组内的分布。
  const regionOptions = useMemo(
    () => getHomeRegionOptions(groupFilteredStructures),
    [groupFilteredStructures],
  );
  const filteredStructures = useMemo(
    () =>
      selectedRegion === HOME_ALL_REGION
        ? groupFilteredStructures
        : groupFilteredStructures.filter(
            (node) => getDisplayRegionCode(node.region) === selectedRegion,
          ),
    [groupFilteredStructures, selectedRegion],
  );

  // 排序与高级筛选输入：不需要实时指标时走结构态；需要实时指标时拼 live。
  const baseSourceNodes = useMemo(() => {
    if (!needsLiveOrder) {
      return filteredStructures.map(structureAsSortable);
    }
    const allowed = new Set(filteredStructures.map((node) => node.uuid));
    return liveNodes.filter((node) => allowed.has(node.uuid));
  }, [needsLiveOrder, filteredStructures, liveNodes]);

  const metricsByUuid = useMemo(() => {
    const map = new Map<string, NodeMetrics>();
    for (const node of baseSourceNodes) {
      const m = getNodeMetricsSnapshot(node.uuid);
      if (m) map.set(node.uuid, m);
    }
    return map;
  }, [baseSourceNodes]);

  // 应用全字段关键字搜索、在线状态筛选与多维度规则过滤。
  const sortSourceNodes = useMemo(
    () =>
      filterHomeNodes(baseSourceNodes, filterState.filter, {
        metaByUuid,
        metricsByUuid,
        nameByUuid,
        now: attentionClock,
      }),
    [baseSourceNodes, filterState.filter, metaByUuid, metricsByUuid, nameByUuid, attentionClock],
  );

  // 排序在筛选之后。Doraemon 定制：离线位置按主题设置（置顶/置底/原位置，默认原位置；
  // 按「在线状态」本身排序时不叠加分区，见 homeSort);实时网速走防抖(键平滑+滞回+5s 重排)。
  const sortedNodes = useHomeNodeOrder({
    nodes: sortSourceNodes,
    field: sortField,
    direction: sortDirection,
    nameByUuid,
    metaByUuid,
    metricsByUuid,
    offlinePosition: themeSettings.offlineNodePosition,
  });

  const attentionByUuid = useNodeAttention(
    sortedNodes,
    allMeta,
    themeSettings.attentionThresholds,
    attentionEnabled,
    attentionClock,
  );

  // 异常置顶是排序之上的一层稳定分区：先按站长选的维度排好，再把命中的整体提前，
  // 组内保持原有相对顺序。离线不算异常（见 nodeAttention 的 AttentionLevel）；
  // 异常分区之后再套一次离线位置，保证离线置顶/置底不被异常置顶冲掉。
  const orderedNodes = useMemo(() => {
    let ordered = sortedNodes;
    if (attentionByUuid.size > 0) {
      const flagged: HomeNodeSummary[] = [];
      const rest: HomeNodeSummary[] = [];
      for (const node of sortedNodes) {
        if (attentionByUuid.has(node.uuid)) flagged.push(node);
        else rest.push(node);
      }
      ordered = [...flagged, ...rest];
    }
    return sortField === "online"
      ? ordered
      : applyOfflinePosition(ordered, themeSettings.offlineNodePosition);
  }, [sortedNodes, attentionByUuid, sortField, themeSettings.offlineNodePosition]);

  useEffect(() => {
    if (selectedGroup !== HOME_ALL_GROUP && !groupOptions.some((group) => group.label === selectedGroup)) {
      setSelectedGroup(HOME_ALL_GROUP);
    }
  }, [groupOptions, selectedGroup]);

  // 选中的地区在当前分组里不存在了(切换分组/节点变化)就回到全部。
  useEffect(() => {
    if (
      selectedRegion !== HOME_ALL_REGION &&
      !regionOptions.some((option) => option.code === selectedRegion)
    ) {
      setSelectedRegion(HOME_ALL_REGION);
    }
  }, [regionOptions, selectedRegion]);

  // 地区栏被配置关闭(热更新)时,清掉可能残留的地区筛选,否则会留下一个不可见的过滤条件。
  // Doraemon 定制 v1.0.30 追加：地图还开着时不清除——地图本身就是地区筛选
  // 入口（能点选也能取消），此前地区栏关、地图开时点国家立刻被清掉。
  const mapFilterVisible = showHomeOverview && themeSettings.showWorldMap;
  useEffect(() => {
    if (!themeSettings.showRegionBar && !mapFilterVisible && selectedRegion !== HOME_ALL_REGION) {
      setSelectedRegion(HOME_ALL_REGION);
    }
  }, [themeSettings.showRegionBar, mapFilterVisible, selectedRegion]);

  useEffect(() => {
    if (!themeSettings.showGroupTabs && selectedGroup !== HOME_ALL_GROUP) {
      setSelectedGroup(HOME_ALL_GROUP);
    }
  }, [themeSettings.showGroupTabs, selectedGroup]);

  // 卡片列表只随 UUID 集合/顺序变化；卡片内部各自订阅实时数据。
  const uuidsKey = useMemo(
    () => orderedNodes.map((node) => node.uuid).join(UUID_KEY_SEPARATOR),
    [orderedNodes],
  );
  const orderedUuids = useMemo(
    () => (uuidsKey ? uuidsKey.split(UUID_KEY_SEPARATOR) : []),
    [uuidsKey],
  );
  // 列表档由下方 NodeListView 渲染,这里不必构造卡片元素。
  const cards = useMemo(() => {
    if (mode === "list") return null;
    const Card = mode === "mini" ? MiniNodeCard : mode === "compact" ? CompactNodeCard : NodeCard;
    return orderedUuids.map((uuid) => <CardSlot key={uuid} uuid={uuid} Card={Card} />);
  }, [orderedUuids, mode]);
  // v1.0.75：阶段2只挂首屏可见卡（按视口宽估列数、按视图估行数），
  // 其余阶段4补齐；阶段完成后筛选/排序/切视图直接全量渲染不缺卡。
  const firstScreenCardCount = useMemo(() => {
    if (typeof window === "undefined") return 8;
    if (mode === "list") return 12;
    const cardHeight = mode === "mini" ? 240 : mode === "compact" ? 340 : 420;
    const columns = Math.max(1, Math.floor((window.innerWidth - 32) / (themeSettings.cardMinWidthPx + themeSettings.cardGapPx)));
    const rows = Math.max(1, Math.ceil(window.innerHeight / (cardHeight + themeSettings.cardGapPx)));
    return Math.max(columns, columns * rows);
    // 只按首次挂载视口估算，之后不随 resize 改首屏张数。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Doraemon 定制 v1.0.78：延迟/丢包条按屏幕顺序分屏填（第一屏→
  // 第二屏→第三屏后台提前补齐，不等滚动），一屏张数与首屏卡一致。
  useHomepagePingOverview(orderedUuids, firstScreenCardCount);
  const contentRevision = `${selectedGroup}${UUID_KEY_SEPARATOR}${selectedRegion}`;
  // Doraemon 定制：清空全部筛选 = 分组+地区+状态+搜索+快速/字段条件全清。
  const clearAllFilters = () => {
    setSelectedGroup(HOME_ALL_GROUP);
    setSelectedRegion(HOME_ALL_REGION);
    filterState.clearFilter();
  };
  const hasGroupRegionFilter =
    selectedGroup !== HOME_ALL_GROUP || selectedRegion !== HOME_ALL_REGION;
  const showGroupTabs =
    themeSettings.isReady && themeSettings.showGroupTabs && groupOptions.length > 0;
  const showHomeSort = sortEnabled && visibleStructures.length > 1;
  // 地区栏:只有一个地区时筛选无意义,>1 才显示。
  const showRegionBar =
    themeSettings.isReady && themeSettings.showRegionBar && regionOptions.length > 1;
  // 分组标签栏与卡片网格共用列定义，让标签栏左缘对齐首卡。
  const isMini = mode === "mini";
  const isList = mode === "list";
  const { className: gridClassName } = GRID_LAYOUT[mode];
  // Doraemon 定制：卡片最小宽/间距可配（大卡基准，小卡 -20、mini -100 派生）。
  const minColumnWidth =
    mode === "mini"
      ? Math.max(200, themeSettings.cardMinWidthPx - 100)
      : mode === "compact"
        ? Math.max(240, themeSettings.cardMinWidthPx - 20)
        : themeSettings.cardMinWidthPx;
  const gridWrapClassName = isMini ? `${gridClassName} node-grid-mini` : gridClassName;
  const gridStyle = isList
    ? undefined
    : isMini
      ? ({ "--mini-card-min-width": `${minColumnWidth}px`, gap: themeSettings.cardGapPx } as MiniGridStyle)
      : { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${minColumnWidth}px), 1fr))`, gap: themeSettings.cardGapPx };
  // 迷你与列表档的控件栏借用小卡列宽，避免跟随密集内容列而被压窄。
  const borrowControlsGrid = isMini || isList;
  const controlsWrapClassName = borrowControlsGrid
    ? "grid gap-3 home-controls-bar mb-4"
    : `${gridWrapClassName} home-controls-bar mb-4`;
  const controlsStyle = borrowControlsGrid
    ? { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, 340px), 1fr))` }
    : gridStyle;

  // FLIP 重排:排序/筛选/卡片视图切换时,留下来的卡片滑到新位置;
  // 分组集合完全替换、没有共同卡片可做 FLIP 时,contentRevision 负责整体淡入反馈。
  const gridRef = useRef<HTMLDivElement>(null);
  useLayoutTransition(gridRef, orderedUuids, mode, contentRevision);

  if (!themeSettings.isReady || !storeHydrated) {
    if (!nodeInfoError) return <HomeLoadingSkeleton siteName={siteName} />;
    return (
      <div
        className="home-empty-state"
        role="alert"
        aria-live="assertive"
      >
        <span className="home-empty-state-title">无法读取节点列表</span>
        <span className="home-empty-state-desc">
          这是整站配置同步失败，不是某一台机器离线。正在自动重试后端接口。
        </span>
      </div>
    );
  }

  // 首页概览卡在「空节点」与正常两个分支里完全一致，提取一次复用。
  const homeHeader = (
    <>
      <HomeBrand siteName={siteName} />
      {showSiteSyncBanner && (
        <div className="home-sync-banner" role="status" aria-live="polite">
          <strong>整站实时通道异常</strong>
          <span>当前展示最近缓存；卡片标红/降饱和仍表示单节点离线，两者含义不同。</span>
        </div>
      )}
      {showHomeOverview && (
        <HomeOverviewLive
          dense={mode === "mini" || mode === "list"}
          onWarmTraffic={warmTrafficPage}
          nameByUuid={nameByUuid}
          visibleUuidSet={visibleUuidSet}
          visibleMeta={visibleMeta}
          selectedRegion={selectedRegion}
          onSelectRegion={handleMapSelectRegion}
          groupFilterKey={selectedGroup}
          renderStage={renderStage}
        />
      )}
    </>
  );

  if (visibleStructures.length === 0) {
    return (
      <>
        {homeHeader}
        <div className="home-empty-state" role="status" aria-live="polite">
          <span className="home-empty-state-title">尚未连接到任何节点</span>
          <span className="home-empty-state-desc">
            后端尚未登记可展示的机器。若你刚添加节点，请稍候推送；管理员也可前往后台检查。
          </span>
        </div>
      </>
    );
  }

  return (
    // 卡片从 context 读各自的判定结果，避免每张卡再算一遍（见 useNodeAttention）。
    <AttentionProvider value={attentionByUuid}>
      {homeHeader}
      {renderStage < 2 ? (
        // v1.0.75：节点区阶段2上屏，此前等高占位防滚动位置跳动。
        <div className="home-stage-nodes-placeholder" aria-hidden />
      ) : (
      <>
      {(showGroupTabs || showHomeSort) && (
        // 分组标签落首列、排序钉在末列右侧；窄屏时两者保持在同一控件栏内。
        <div className={controlsWrapClassName} style={controlsStyle}>
          {showGroupTabs && (
            <GroupTabs
              groups={groupOptions}
              totalCount={visibleStructures.length}
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
            />
          )}
          {showHomeSort && <HomeSortControl state={sort} />}
        </div>
      )}
      {showRegionBar && (
        <RegionTabs
          regions={regionOptions}
          totalCount={groupFilteredStructures.length}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
        />
      )}
      <NodeDataToolbar
        allNodes={baseSourceNodes}
        matchedCount={orderedUuids.length}
        totalCount={visibleStructures.length}
        metaByUuid={metaByUuid}
        metricsByUuid={metricsByUuid}
        nameByUuid={nameByUuid}
        sortState={sort}
        showSortInToolbar={!showHomeSort}
        onClearAll={clearAllFilters}
        externalFilterActive={hasGroupRegionFilter}
      />
      {orderedUuids.length === 0 && (
        <div className="home-empty-state" role="status" aria-live="polite">
          <span className="home-empty-state-title">没有符合当前筛选条件的节点</span>
          <span className="home-empty-state-desc">
            请尝试调整搜索关键字或放宽字段过滤规则。
          </span>
          <button
            type="button"
            className="node-toolbar-primary-btn home-empty-clear-btn mt-2"
            onClick={clearAllFilters}
          >
            清空全部筛选条件
          </button>
        </div>
      )}
      {isList ? (
        <>
          <Suspense fallback={<NodeCardSkeleton />}>
            <NodeListView
              uuids={renderStage >= 4 ? orderedUuids : orderedUuids.slice(0, firstScreenCardCount)}
              contentRevision={contentRevision}
            />
          </Suspense>
          {renderStage < 4 && orderedUuids.length > firstScreenCardCount && (
            <div
              className="home-stage-card-placeholder"
              style={{ minHeight: (orderedUuids.length - firstScreenCardCount) * 56 }}
              aria-hidden
            />
          )}
        </>
      ) : (
        <TodayTrafficTotalsScope
          uuids={trafficUuids}
          enabled={themeSettings.isReady && themeSettings.showBillingBlock}
        >
          <div ref={gridRef} className={gridWrapClassName} style={gridStyle}>
            {renderStage >= 4 ? cards : cards?.slice(0, firstScreenCardCount)}
            {renderStage < 4 &&
              orderedUuids.slice(firstScreenCardCount).map((uuid) => (
                <div
                  key={`stage-placeholder-${uuid}`}
                  className="min-w-0 home-stage-card-placeholder"
                  style={{ minHeight: mode === "mini" ? 240 : mode === "compact" ? 340 : 420 }}
                  aria-hidden
                />
              ))}
          </div>
        </TodayTrafficTotalsScope>
      )}
      </>
      )}
      <BackToTopButton />
    </AttentionProvider>
  );
}
