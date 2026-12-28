import { memo, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpFromLine,
  Calendar,
  CalendarClock,
  Clock3,
  Database,
  Cpu,
  HardDrive,
  MemoryStick,
  Unplug,
} from "@/components/ui/icons";
import { clsx } from "clsx";
import { Flag } from "@/components/ui/Flag";
import { OsLogo } from "@/components/ui/OsLogo";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
import { PriceChipIcon } from "./PriceChipIcon";
import { IpStackBadges } from "./IpStackBadges";
import { PingTaskTabs } from "./PingTaskTabs";
import { ConnectionsLine } from "./ConnectionsLine";
import { NodeHistoryStrip } from "./NodeHistoryStrip";
import { attentionAttrs } from "@/utils/nodeAttention";
import { AttentionReasons } from "./AttentionReasons";
import { useNodeCardModel, type NodePingSeries } from "@/hooks/useNodeCardModel";
import { useNodeStatusFlash } from "@/hooks/useNodeStatusFlash";
import { usePreferences } from "@/hooks/usePreferences";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useTodayTrafficTotal } from "@/hooks/useTodayTrafficStats";
import { useCanvasRedrawKey } from "@/hooks/useMetricColors";
// Doraemon 定制：迷你卡柱子同样用渐变色 + hover 长高增饱和 + 同款 tooltip。
import { latencyBarColor, lossBarColor, saturateColor, speedRateColor } from "@/utils/metricTone";
import { PingBucketTooltip, pingBucketAnchorPercent } from "./PingBucketTooltip";
import { OfflineOverlay } from "./OfflineOverlay";
import {
  clamp01,
  joinTagTitle,
  metricBarPaint,
  nodeDetailLinkLabels,
  pingEmptyLabels,
  PING_BAR_RADIUS,
  PING_BAR_COUNT_MINI_MAX,
  pingDisplayEqual,
  pingSeriesDisplayEqual,
} from "./nodeCardShared";
import { formatPingHourStatsTitle } from "./pingBucketText";
import { formatBytes, formatCapacityPair, formatNumber, type ByteRateDisplay } from "@/utils/format";
import { UNLIMITED_TRAFFIC_LABEL, UNLIMITED_TRAFFIC_SYMBOL } from "@/utils/traffic";
import { UnlimitedText } from "./UnlimitedSymbol";
import type { NodeInfo, NodeMetrics, PingOverviewItem, PingOverviewBucket } from "@/types/komari";
import type { NodeHistory } from "@/utils/nodeHistory";

// 迷你卡固定为巡检布局，不跟随紧凑卡的可选指标开关；数据仍走共享模型。

type MiniNode = NodeInfo & NodeMetrics;
type MiniTag = { label: string; color: string };

const MiniHeader = memo(function MiniHeader({
  node,
  osName,
  isOffline,
  lastSeen,
}: {
  node: MiniNode;
  osName: string;
  isOffline: boolean;
  lastSeen: string | null;
}) {
  const detailLabels = nodeDetailLinkLabels(node.name, osName, {
    offline: isOffline,
    lastSeen,
  });
  const detailHref = `/instance/${encodeURIComponent(node.uuid)}`;
  return (
    <header className="mini-node-header">
      {/* Doraemon 定制：mini 与大/小一致，状态点→国旗→名称。 */}
      <span
        className="server-status-dot"
        data-online={isOffline ? "false" : "true"}
        title={isOffline ? "离线" : "在线"}
        aria-hidden
      />
      <Flag region={node.region} size={14} />
      <Link
        to={detailHref}
        className="mini-node-title"
        title={node.name}
        aria-label={`${node.name}${isOffline ? "，离线" : ""}`}
      >
        {node.name}
      </Link>
      <Link
        to={detailHref}
        className="mini-node-os"
        title={detailLabels.title}
        aria-label={detailLabels.ariaLabel}
      >
        <OsLogo value={node.os} size={14} />
      </Link>
    </header>
  );
}, (prev, next) =>
  // v1.0.45 性能：头部静态信息不变时跳过。
  prev.osName === next.osName && prev.isOffline === next.isOffline &&
  prev.lastSeen === next.lastSeen && prev.node.uuid === next.node.uuid &&
  prev.node.name === next.node.name && prev.node.region === next.node.region &&
  prev.node.os === next.node.os);

// Doraemon 定制：mini 标签行与大卡/小视图统一——在线天数最前，然后
// 分组、IPv4/IPv6、价格/免费、标签依次排；放不下整行换行，标签独占
// 一行全显示。离线卡只留分组+标签：在线天数、IPv4/IPv6、价格/免费
// 直接不渲染、不占位，分组+标签自动顶到行首；在线卡不动。
const MiniChips = memo(function MiniChips({
  subtitle,
  onlineBadge,
  tags,
  renewalPrice,
  ipv4,
  ipv6,
  ipv4Blocked,
  isOffline,
}: {
  subtitle: string;
  onlineBadge: string;
  tags: MiniTag[];
  renewalPrice: string | null;
  ipv4?: string | null;
  ipv6?: string | null;
  ipv4Blocked: boolean;
  isOffline: boolean;
}) {
  const tagTitle = joinTagTitle(tags);
  // 离线且无分组无标签时整行不渲染，不留空白行占位。
  if (isOffline && !subtitle && tags.length === 0) return null;
  return (
    <div className="mini-node-chip-row">
      {!isOffline && <span className="server-card-uptime-badge">{onlineBadge}</span>}
      {subtitle && (
        <span className="server-card-subtitle" title={subtitle}>
          {subtitle}
        </span>
      )}
      {!isOffline && <IpStackBadges ipv4={ipv4} ipv6={ipv6} ipv4Blocked={ipv4Blocked} />}
      {!isOffline && renewalPrice && (
        <span
          className={
            renewalPrice === "免费"
              ? "mini-node-price-tag is-free"
              : "mini-node-price-tag"
          }
          title={`续费价格 ${renewalPrice}`}
        >
          <PriceChipIcon price={renewalPrice} size={13} />
          {renewalPrice}
        </span>
      )}
      {tags.length > 0 && (
        <div className="mini-node-tag-lane" title={tagTitle}>
          {tags.map((tag, index) => (
            <span key={`${tag.label}-${index}`} className="mini-node-tag" data-tag={tag.color}>
              {tag.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：胶囊行内容不变时跳过。
  prev.subtitle === next.subtitle && prev.onlineBadge === next.onlineBadge &&
  prev.renewalPrice === next.renewalPrice && prev.ipv4 === next.ipv4 &&
  prev.ipv6 === next.ipv6 && prev.ipv4Blocked === next.ipv4Blocked && prev.isOffline === next.isOffline && prev.tags.length === next.tags.length && prev.tags.every((t,i)=>t.label===next.tags[i].label && t.color===next.tags[i].color));

type MiniMetricStyle = CSSProperties & {
  "--mini-metric-fill": string;
  "--mini-metric-color": string;
};

const MiniMetricBar = memo(function MiniMetricBar({
  icon,
  label,
  labelNote,
  labelNoteTitle,
  valueText,
  valueTitle,
  unit,
  detailText,
  detailTitle,
  fraction,
  paint,
}: {
  icon: ReactNode;
  label: string;
  /** Doraemon 定制：标签旁弱化小字（如流量口径英文原始值「max」），空则不显示。 */
  labelNote?: string;
  /** Doraemon 定制：labelNote 的中文全称（如「取最大」），供 title 使用。 */
  labelNoteTitle?: string;
  valueText: string;
  /** v1.0.64：数值悬停说明（如流量 ∞ 的「无限流量」）。 */
  valueTitle?: string;
  unit?: string;
  detailText?: string;
  /** v1.0.64：副信息悬停说明，缺省用 detailText 本身。 */
  detailTitle?: string;
  fraction: number;
  paint: string;
}) {
  const clamped = clamp01(fraction);
  const fullValue = `${valueText}${unit ?? ""}`;
  // Doraemon 定制：变红阈值读主题设置（默认 90%），四视图统一。
  const { metricBarRedThresholdPct } = useThemeSettings();
  const style: MiniMetricStyle = {
    "--mini-metric-fill": `${(Math.round(clamped * 18) / 18) * 100}%`, // v1.0.45：18 段量化（与大卡一致）
    "--mini-metric-color": metricBarPaint(paint, clamped, metricBarRedThresholdPct),
  };

  return (
    <div className="metric-item mini-metric-item">
      <div className="mini-metric-head">
        <span className="mini-metric-label">
          {icon}
          {label}
          {/* Doraemon 定制：口径小标签弱化显示，不挤压右侧百分比。 */}
          {labelNote && (
            <span className="metric-label-note" title={labelNoteTitle}>
              · {labelNote}
            </span>
          )}
        </span>
        <span
          className="mini-metric-value tabular"
          title={valueTitle ?? `${label}${labelNote ? ` · ${labelNoteTitle ?? labelNote}` : ""} ${fullValue}`}
        >
          <strong><UnlimitedText text={valueText} /></strong>
          {unit && <small>{unit}</small>}
        </span>
      </div>
      {/* Doraemon 定制：mini 指标跟大卡一样带副信息行，普通文字色不变色。 */}
      <div className="mini-metric-detail" title={detailTitle ?? detailText}>
        {detailText ? <UnlimitedText text={detailText} /> : "\u00A0"}
      </div>
      <span className="mini-metric-track" style={style} aria-hidden />
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：按显示值比较，icon 每 tick 新建不参与；填充 18 段量化。
  prev.label === next.label &&
  prev.labelNote === next.labelNote &&
  prev.labelNoteTitle === next.labelNoteTitle &&
  prev.valueText === next.valueText &&
  prev.valueTitle === next.valueTitle &&
  prev.unit === next.unit &&
  prev.detailText === next.detailText &&
  prev.detailTitle === next.detailTitle &&
  prev.paint === next.paint &&
  Math.round(clamp01(prev.fraction) * 18) === Math.round(clamp01(next.fraction) * 18) &&
  (prev.fraction >= 0.9) === (next.fraction >= 0.9));

// Doraemon 定制：mini 指标跟大卡一样——CPU/内存/硬盘/流量 2×2，
// 百分比一位小数，副信息分别为负载三值/容量/容量/已用上限，
// 条色接同一套配色变量、达到变红阈值（默认 ≥90%，主题设置可改）统一红色（metricBarPaint）。
const MiniVitals = memo(function MiniVitals({
  node,
  traffic,
}: {
  node: MiniNode;
  traffic: {
    fraction: number;
    detail: string;
    remainingLabel: string;
    unlimited: boolean;
    typeShortLabel?: string;
    /** Doraemon 定制：口径中文全称（title 用），与英文原始值标签配套。 */
    typeLabel?: string;
  };
}) {
  const unlimited = traffic.unlimited;
  return (
    <div className="mini-node-vitals">
      <MiniMetricBar
        icon={<Cpu size={12} strokeWidth={2} />}
        label="CPU"
        valueText={formatNumber(node.cpuPct)}
        unit="%"
        detailText={`${formatNumber(node.load1)}, ${formatNumber(node.load5)}, ${formatNumber(node.load15)}`}
        fraction={node.cpuPct / 100}
        paint="var(--progress-cpu)"
      />
      <MiniMetricBar
        icon={<MemoryStick size={12} strokeWidth={2} />}
        label="内存"
        valueText={formatNumber(node.ramPct)}
        unit="%"
        detailText={formatCapacityPair(node.ramUsed, node.ramTotal)}
        fraction={node.ramPct / 100}
        paint="var(--progress-memory)"
      />
      <MiniMetricBar
        icon={<HardDrive size={12} strokeWidth={2} />}
        label="硬盘"
        valueText={formatNumber(node.diskPct)}
        unit="%"
        detailText={formatCapacityPair(node.diskUsed, node.diskTotal)}
        fraction={node.diskPct / 100}
        paint="var(--progress-disk)"
      />
      <MiniMetricBar
        icon={<Database size={12} strokeWidth={2} />}
        label="流量"
        labelNote={traffic.typeShortLabel || undefined}
        labelNoteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}
        valueText={unlimited ? UNLIMITED_TRAFFIC_SYMBOL : formatNumber((traffic.fraction * 100))}
        valueTitle={unlimited ? UNLIMITED_TRAFFIC_LABEL : undefined}
        unit={unlimited ? undefined : "%"}
        detailText={traffic.detail}
        detailTitle={unlimited ? `${traffic.detail} · ${UNLIMITED_TRAFFIC_LABEL}` : undefined}
        fraction={traffic.fraction}
        paint="var(--status-success)"
      />
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：整段按显示值比较，node 每 tick 换引用不带动四条重建。
  formatNumber(prev.node.cpuPct) === formatNumber(next.node.cpuPct) &&
  formatNumber(prev.node.load1) === formatNumber(next.node.load1) &&
  formatNumber(prev.node.load5) === formatNumber(next.node.load5) &&
  formatNumber(prev.node.load15) === formatNumber(next.node.load15) &&
  formatNumber(prev.node.ramPct) === formatNumber(next.node.ramPct) &&
  formatCapacityPair(prev.node.ramUsed, prev.node.ramTotal) === formatCapacityPair(next.node.ramUsed, next.node.ramTotal) &&
  formatNumber(prev.node.diskPct) === formatNumber(next.node.diskPct) &&
  formatCapacityPair(prev.node.diskUsed, prev.node.diskTotal) === formatCapacityPair(next.node.diskUsed, next.node.diskTotal) &&
  prev.traffic.unlimited === next.traffic.unlimited &&
  prev.traffic.detail === next.traffic.detail &&
  prev.traffic.typeShortLabel === next.traffic.typeShortLabel &&
  formatNumber((prev.traffic.fraction * 100)) === formatNumber((next.traffic.fraction * 100)));

function MiniFlowRow({
  icon,
  label,
  value,
  unit,
  color,
  title,
}: {
  icon: ReactNode;
  label?: string;
  value: string;
  unit?: string;
  color?: string;
  title: string;
}) {
  return (
    <span
      className="mini-node-flow-row"
      style={color ? { color } : undefined}
      title={title}
      aria-label={`${title} ${value}${unit ?? ""}`}
    >
      {/* Doraemon 定制：到期/本日文字紧贴左边图标，数字靠 space-between
          顶到右边（手机到期块跨整行时不再整串挤在右边）。 */}
      <span className="mini-node-flow-label">
        <span className="mini-node-flow-arrow">{icon}</span>
        {label && <span>{label}</span>}
      </span>
      <strong className="tabular">
        <AnimatedValue text={value} />
        {unit && <small>{unit}</small>}
      </strong>
    </span>
  );
}

// Doraemon 定制：mini 卡同样拆分式毛玻璃——网速/流量/到期三块挤一挤
// （块间 6px 缝、字号收一档），与大卡一致；三块接主题设置单独显隐
// （showSpeedBlock/showTrafficBlock/showBillingBlock），隐藏后剩余块
// 等分铺满整行（1 块整行、2 块各半、3 块各三分之一，data-block-count
// 供 CSS 做块内弹性排布），三块全关整段不渲染。
const MiniFlow = memo(function MiniFlow({
  node,
  upRate,
  downRate,
  expire,
  expireColor,
}: {
  node: MiniNode;
  upRate: ByteRateDisplay;
  downRate: ByteRateDisplay;
  expire: { value: string; unit: string; title: string };
  expireColor: string;
}) {
  // 本日流量合计来自首页批量查询 context（与详情页同口径），无采样/加载中占位。
  const todayTotal = useTodayTrafficTotal(node.uuid);
  const themeSettings = useThemeSettings();
  const showSpeed = themeSettings.isReady && themeSettings.showSpeedBlock;
  const showTraffic = themeSettings.isReady && themeSettings.showTrafficBlock;
  const showBilling = themeSettings.isReady && themeSettings.showBillingBlock;
  const visibleCount = [showSpeed, showTraffic, showBilling].filter(Boolean).length;
  if (visibleCount === 0) return null;
  return (
    <div
      className="mini-node-flow"
      data-block-count={visibleCount}
    >
      {showSpeed && (
        <div className="mini-node-flow-group" aria-label="实时网速">
          <MiniFlowRow
            icon={<ArrowUp size={11} strokeWidth={2.4} />}
            value={upRate.value}
            unit={upRate.unit}
            color={speedRateColor(upRate.unit)}
            title="实时上行"
          />
          <MiniFlowRow
            icon={<ArrowDown size={11} strokeWidth={2.4} />}
            value={downRate.value}
            unit={downRate.unit}
            color={speedRateColor(downRate.unit)}
            title="实时下行"
          />
        </div>
      )}
      {showTraffic && (
        <div className="mini-node-flow-group" aria-label="累计流量">
          <MiniFlowRow
            icon={
              <span style={{ color: "var(--traffic-up)" }}>
                <ArrowUpFromLine size={11} strokeWidth={2} />
              </span>
            }
            value={formatBytes(node.trafficUp)}
            title="累计上行"
          />
          <MiniFlowRow
            icon={
              <span style={{ color: "var(--traffic-down)" }}>
                <ArrowDownToLine size={11} strokeWidth={2} />
              </span>
            }
            value={formatBytes(node.trafficDown)}
            title="累计下行"
          />
        </div>
      )}
      {showBilling && (
        <div className="mini-node-flow-group" aria-label="到期与本日">
          <MiniFlowRow
            icon={<Calendar size={11} strokeWidth={2} />}
            label="到期"
            value={`${expire.value}${expire.unit}`}
            color={expireColor}
            title={expire.title}
          />
          <MiniFlowRow
            icon={<CalendarClock size={11} strokeWidth={2} />}
            label="本日"
            value={todayTotal == null ? "—" : formatBytes(todayTotal)}
            title="本日流量"
          />
        </div>
      )}
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：整段按显示值比较。
  prev.upRate.value === next.upRate.value && prev.upRate.unit === next.upRate.unit &&
  prev.downRate.value === next.downRate.value && prev.downRate.unit === next.downRate.unit &&
  formatBytes(prev.node.trafficUp) === formatBytes(next.node.trafficUp) &&
  formatBytes(prev.node.trafficDown) === formatBytes(next.node.trafficDown) &&
  prev.expire.value === next.expire.value && prev.expire.unit === next.expire.unit &&
  prev.expireColor === next.expireColor);

function MiniHealthBars({
  buckets,
  kind,
  max,
}: {
  buckets: PingOverviewBucket[];
  kind: "latency" | "loss";
  max?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  // Doraemon 定制：延迟/丢包柱子色标来自主题设置「延迟柱子配色」/「丢包柱子配色」。
  const { latencyBarStops, lossBarStops, timeoutBarColor } = useThemeSettings();
  const width = Math.max(1, buckets.length * 9 - 2); // 7px 柱 + 2px 间距（参考站）
  const safeMax = max && max > 0 ? max : 1;
  const hoveredBucket = hovered == null ? null : buckets[hovered] ?? null;

  return (
    <span
      className="mini-health-bars-wrap"
      onMouseLeave={() => setHovered(null)}
    >
      {hoveredBucket && hovered != null && (
        <PingBucketTooltip
          bucket={hoveredBucket}
          kind={kind}
          anchorPercent={pingBucketAnchorPercent(hovered, buckets.length)}
        />
      )}
      <svg
        className="mini-health-bars"
        viewBox={`0 0 ${width} 23`}
        preserveAspectRatio="none"
        aria-hidden
      >
        {buckets.map((bucket, index) => {
          const latency = bucket.value;
          const hasLatency = latency != null && Number.isFinite(latency) && latency >= 0;
          const loss = bucket.loss;
          const hasLoss = loss != null && Number.isFinite(loss) && bucket.total > 0;
          // 纯超时（有样本全失败）算 active 并用深红，与无样本浅灰区分。
          const timeout = kind === "latency" && !hasLatency && bucket.total > 0;
          const active = kind === "latency" ? hasLatency || timeout : hasLoss;
          void safeMax; // 柱高统一，只靠颜色编码。
          // 平时 14px 居中，hover 长到 22.4px（约 1.6 倍）且更饱和，不变白。
          const barHeight = index === hovered ? 22.4 : 14;
          const baseTone =
            kind === "latency"
              ? timeout
                ? timeoutBarColor
                : hasLatency
                  ? latencyBarColor(latency, latencyBarStops)
                  : "var(--progress-bg)"
              : hasLoss
                ? lossBarColor(loss, lossBarStops, timeoutBarColor)
                : "var(--progress-bg)";
          const tone = index === hovered && active ? saturateColor(baseTone) : baseTone;

          return (
            <rect
              key={bucket.index}
              x={index * 9}
              y={(23 - barHeight) / 2}
              width="7"
              height={barHeight}
              rx={PING_BAR_RADIUS}
              fill={tone}
              opacity={active ? 0.94 : 0.48}
              onMouseEnter={() => setHovered(index)}
            />
          );
        })}
      </svg>
    </span>
  );
}

// 延迟/丢包必显；mini 使用无监听的内联 SVG，避免每张卡创建 Canvas 与观察器。
const MiniHealth = memo(function MiniHealth({
  ping,
  pingBuckets,
  pingSeries,
  activePingIndex,
  onSelectPing,
  latencyColor,
  lossColor,
  hasHomepagePingBinding,
  history,
  redrawKey,
}: {
  ping: PingOverviewItem;
  pingBuckets: PingOverviewBucket[];
  pingSeries: NodePingSeries[];
  activePingIndex: number;
  onSelectPing: (index: number) => void;
  latencyColor: string;
  lossColor: string;
  hasHomepagePingBinding: boolean;
  history: NodeHistory;
  redrawKey: string;
}) {
  const { text: emptyText } = pingEmptyLabels(hasHomepagePingBinding);
  const hourStatsTitle = formatPingHourStatsTitle(ping);
  return (
    // 整组吸底，见 CompactNodeCard 里同名 tail 容器的说明。
    <div className="mini-node-health-group">
      {hasHomepagePingBinding && pingSeries.length > 1 && (
        <div className="mini-node-ping-tabs">
          {/* mini 卡宽放不下「运营商+延迟+丢包%」三段，dense 只显延迟、
              丢包常显（含 0%），与大卡/小视图一致。 */}
          <PingTaskTabs
            view="mini"
            series={pingSeries}
            activeIndex={activePingIndex}
            onSelect={onSelectPing}
            size="small"
          />
        </div>
      )}
      {hasHomepagePingBinding && <div className="mini-node-health">
        <div className="mini-node-health-item">
          <div className="mini-node-health-head">
            <span className="mini-node-health-label">
              <Clock3 size={12} strokeWidth={2} />
              延迟
            </span>
            <strong
              className="mini-node-health-value tabular"
              style={{ color: latencyColor }}
              title={hourStatsTitle ?? undefined}
            >
              {ping.lastValue != null ? (
                <>
                  <AnimatedValue text={formatNumber(ping.lastValue)} />
                  <small>ms</small>
                </>
              ) : (
                <span className="mini-node-health-empty">{emptyText}</span>
              )}
            </strong>
          </div>
          <MiniHealthBars kind="latency" max={ping.max} buckets={pingBuckets} />
        </div>
        <div className="mini-node-health-item">
          <div className="mini-node-health-head">
            <span className="mini-node-health-label">
              <Unplug size={12} strokeWidth={2} />
              丢包
            </span>
            <strong className="mini-node-health-value tabular" style={{ color: lossColor }}>
              {ping.loss != null ? (
                <>
                  <AnimatedValue text={formatNumber(ping.loss)} />
                  <small>%</small>
                </>
              ) : (
                <span className="mini-node-health-empty">{hasHomepagePingBinding ? "-- 无样本" : emptyText}</span>
              )}
            </strong>
          </div>
          <MiniHealthBars kind="loss" buckets={pingBuckets} />
        </div>
      </div>}
      {/* 迷你卡同样只画条，上报率在 tooltip 里。 */}
      <NodeHistoryStrip history={history} redrawKey={redrawKey} height={12} />
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：ping 显示值不变时整区跳过（对象每 tick 换引用）。
  pingDisplayEqual(prev.ping, next.ping) &&
  prev.pingBuckets === next.pingBuckets &&
  pingSeriesDisplayEqual(prev.pingSeries, next.pingSeries) &&
  prev.activePingIndex === next.activePingIndex &&
  prev.latencyColor === next.latencyColor &&
  prev.lossColor === next.lossColor &&
  prev.hasHomepagePingBinding === next.hasHomepagePingBinding &&
  prev.history === next.history &&
  prev.redrawKey === next.redrawKey);

export const MiniNodeCard = memo(function MiniNodeCard({ uuid, live = true }: { uuid: string; live?: boolean }) {
  const { resolvedAppearance } = usePreferences();
  const themeSettings = useThemeSettings();
  // Doraemon 定制：TCP/UDP 连接行与大卡统一，同一开关控制，放在延迟区上方。
  const showConnections = themeSettings.isReady && themeSettings.showConnections;
  const redrawKey = useCanvasRedrawKey();
  // 桶数跟随设置，mini 上限 12 保柱宽真 7px。
  const model = useNodeCardModel(uuid, Math.min(themeSettings.pingBarBucketCount, PING_BAR_COUNT_MINI_MAX), live);
  // 多任务时选中的任务序号。任务数变化(改绑定)后可能越界,取用处再夹一次。
  const [activePingIndex, setActivePingIndex] = useState(0);
  // 骨架分支之前调用(hook 数量恒定):数据未就位时传 null,不会播闪烁。
  const statusFlash = useNodeStatusFlash(
    model.node ? model.node.online : null,
    model.attention,
  );

  if (!model.node) {
    return (
      <article className="mini-node-card skeleton-mini" aria-busy>
        <div className="skeleton-mini-header">
          <span className="skeleton-block" style={{ width: 14, height: 14, borderRadius: 3 }} />
          <span className="skeleton-block" style={{ width: "55%", height: 14 }} />
          <span className="skeleton-block" style={{ width: 14, height: 14, borderRadius: 3 }} />
        </div>
        <div className="skeleton-mini-chips">
          <span className="skeleton-block" style={{ width: 48, height: 20, borderRadius: 7 }} />
          <span className="skeleton-block" style={{ width: 36, height: 20, borderRadius: 7 }} />
        </div>
        <div className="skeleton-mini-vitals">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton-mini-gauge">
              <span className="skeleton-block" style={{ width: "70%", height: 10 }} />
              <span className="skeleton-block" style={{ width: "100%", height: 6, borderRadius: 3 }} />
            </div>
          ))}
        </div>
        <div className="skeleton-mini-flow">
          <span className="skeleton-block" style={{ width: "40%", height: 11 }} />
          <span className="skeleton-block" style={{ width: "40%", height: 11 }} />
        </div>
        <div className="skeleton-mini-health">
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="skeleton-mini-health-item">
              <span className="skeleton-block" style={{ width: "60%", height: 10 }} />
              <span className="skeleton-block" style={{ width: "100%", height: 12, borderRadius: 3 }} />
            </div>
          ))}
        </div>
      </article>
    );
  }

  const {
    node,
    pingSeries,
    footerTags,
    subtitle,
    uptime,
    renewalPrice,
    upRate,
    downRate,
    expire,
    expireColor,
    traffic,
    hasHomepagePingBinding,
    isOffline,
    osName,
    attention,
    history,
    ipv4Blocked,
  } = model;
  const pingIndex = Math.min(activePingIndex, pingSeries.length - 1);
  const { ping, buckets: pingBuckets, latencyColor, lossColor } = pingSeries[pingIndex];

  return (
    // content-enter 只挂 article:骨架换成真实内容时 article 首次挂载,淡入一次;
    // 之后实时刷新不重建 article,不会重播。
    <article
      className={clsx("mini-node-card content-enter", isOffline && "is-offline", statusFlash.className)}
      onAnimationEnd={statusFlash.onAnimationEnd}
      data-appearance={resolvedAppearance}
      {...attentionAttrs(attention)}
    >
      {isOffline && <OfflineOverlay offlineSince={model.offlineSince} />}
      <MiniHeader
        node={node}
        osName={osName}
        isOffline={isOffline}
        lastSeen={model.lastSeen}
      />
      <AttentionReasons attention={attention} />
      <MiniChips
        subtitle={subtitle}
        onlineBadge={
          model.lastSeen ? `离线 ${model.lastSeen}` : `在线 ${uptime.value}${uptime.unit}`
        }
        tags={footerTags}
        renewalPrice={renewalPrice}
        ipv4={node.ipv4}
        ipv6={node.ipv6}
        ipv4Blocked={ipv4Blocked}
        isOffline={isOffline}
      />
      <MiniVitals node={node} traffic={traffic} />
      <MiniFlow
        node={node}
        upRate={upRate}
        downRate={downRate}
        expire={expire}
        expireColor={expireColor}
      />
      {(showConnections || hasHomepagePingBinding || history.slots.length > 0) && (
        <div className="mini-node-tail">
          {showConnections && (
            <ConnectionsLine tcp={node.connectionsTcp} udp={node.connectionsUdp} />
          )}
          <MiniHealth
            ping={ping}
            pingBuckets={pingBuckets}
            pingSeries={pingSeries}
            activePingIndex={pingIndex}
            onSelectPing={setActivePingIndex}
            latencyColor={latencyColor}
            lossColor={lossColor}
            hasHomepagePingBinding={hasHomepagePingBinding}
            history={history}
            redrawKey={redrawKey}
          />
        </div>
      )}
    </article>
  );
});
