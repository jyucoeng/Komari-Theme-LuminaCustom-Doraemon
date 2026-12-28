import { memo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpFromLine,
  Calendar,
  CalendarClock,
  Clock3,
  Cpu,
  Database,
  HardDrive,
  MemoryStick,
  Unplug,
} from "@/components/ui/icons";
import { clsx } from "clsx";
import { Flag } from "@/components/ui/Flag";
import { OsLogo } from "@/components/ui/OsLogo";
import { useNodeCardModel, type NodePingSeries } from "@/hooks/useNodeCardModel";
import { useNodeStatusFlash } from "@/hooks/useNodeStatusFlash";
import { useCanvasRedrawKey } from "@/hooks/useMetricColors";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useTodayTrafficTotal } from "@/hooks/useTodayTrafficStats";
import { formatBytes, formatCapacityPair, formatNumber } from "@/utils/format";
import {
  // Doraemon 定制：柱子用渐变色（数字五档色在模型层）。
  latencyBarColor,
  lossBarColor,
  speedRateColor,
} from "@/utils/metricTone";
import { formatHealthBucketTooltip, formatPingHourStatsTitle } from "./pingBucketText";
import { PingBucketTooltip } from "./PingBucketTooltip";
import { OfflineOverlay } from "./OfflineOverlay";
import {
  clamp01,
  joinTagTitle,
  metricBarPaint,
  nodeDetailLinkLabels,
  pingEmptyLabels,
  PING_BAR_COUNT_COMPACT_MAX,
  pingDisplayEqual,
  pingSeriesDisplayEqual,
} from "./nodeCardShared";
import { IpStackBadges } from "./IpStackBadges";
import { PingTaskTabs } from "./PingTaskTabs";
import { ConnectionsLine } from "./ConnectionsLine";
import { NodeHistoryStrip } from "./NodeHistoryStrip";
import { attentionAttrs } from "@/utils/nodeAttention";
import { AttentionReasons } from "./AttentionReasons";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
import type {
  NodeInfo,
  NodeMetrics,
  PingOverviewBucket,
  PingOverviewItem,
} from "@/types/komari";
import type { ByteRateDisplay } from "@/utils/format";
import { UNLIMITED_TRAFFIC_LABEL, UNLIMITED_TRAFFIC_SYMBOL, type TrafficDisplay } from "@/utils/traffic";
import { UnlimitedText } from "./UnlimitedSymbol";
import type { NodeHistory } from "@/utils/nodeHistory";

type CompactNode = NodeInfo & NodeMetrics;
type CompactTag = { label: string; color: string };
type CompactExpire = { value: string; unit: string; title: string };

const CompactGauge = memo(function CompactGauge({
  icon,
  label,
  labelNote,
  labelNoteTitle,
  value,
  valueTitle,
  detail,
  detailTitle,
  color,
  fraction,
}: {
  icon: ReactNode;
  label: string;
  /** Doraemon 定制：标签旁弱化小字（如流量口径英文原始值「max」），空则不显示。 */
  labelNote?: string;
  /** Doraemon 定制：labelNote 的中文全称（如「取最大」），供 title 使用。 */
  labelNoteTitle?: string;
  value: string;
  /** v1.0.64：数值悬停说明（如流量 ∞ 的「无限流量」），并入整块 title。 */
  valueTitle?: string;
  detail?: string;
  /** v1.0.64：副信息悬停说明，并入整块 title。 */
  detailTitle?: string;
  color: string;
  fraction: number;
}) {
  // 单元素分段条:填充用一个 hard-stop 渐变到 fraction 处,再叠一个重复 mask 打出
  // 18 个段间空隙。替代了 18 个逐段 <span>(每卡 ×4 个 gauge)—— 那些 span 在每个
  // 屏外卡片上每 tick 的 reconcile + 样式重算曾是渲染开销大头。
  // Doraemon 定制：变红阈值读主题设置（默认 90%），四视图统一。
  const { metricBarRedThresholdPct } = useThemeSettings();
  const style = {
    "--compact-gauge-color": metricBarPaint(color, fraction, metricBarRedThresholdPct),
    "--compact-gauge-fill": `${(Math.round(clamp01(fraction) * 18) / 18) * 100}%`, // v1.0.45：18 段量化，段内变化不改样式（与大卡一致）
  } as CSSProperties;

  return (
    <div
      className="compact-node-gauge"
      style={style}
      title={`${label}${labelNote ? ` · ${labelNoteTitle ?? labelNote}` : ""} ${valueTitle ?? value}${detail ? ` · ${detailTitle ?? detail}` : ""}`}
    >
      <div className="compact-node-gauge-head">
        <span className="compact-node-gauge-label">
          {icon}
          <span>{label}</span>
          {/* Doraemon 定制：口径小标签弱化显示，不挤压右侧百分比。 */}
          {labelNote && (
            <span className="metric-label-note" title={labelNoteTitle}>
              · {labelNote}
            </span>
          )}
        </span>
        <strong className="tabular"><UnlimitedText text={value} /></strong>
      </div>
      {detail && <div className="compact-node-gauge-detail tabular"><UnlimitedText text={detail} /></div>}
      <div className="compact-node-gauge-track" aria-hidden />
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：按显示值比较，icon 每 tick 新建不参与；填充 18 段量化。
  prev.label === next.label &&
  prev.labelNote === next.labelNote &&
  prev.labelNoteTitle === next.labelNoteTitle &&
  prev.value === next.value &&
  prev.valueTitle === next.valueTitle &&
  prev.detail === next.detail &&
  prev.detailTitle === next.detailTitle &&
  prev.color === next.color &&
  Math.round(clamp01(prev.fraction) * 18) === Math.round(clamp01(next.fraction) * 18) &&
  (prev.fraction >= 0.9) === (next.fraction >= 0.9));

function CompactInfoTile({
  label,
  color,
  children,
}: {
  label: string;
  color: string;
  children: ReactNode;
}) {
  const style = { "--compact-info-color": color } as CSSProperties;

  return (
    <div
      className="compact-node-info-tile"
      style={style}
      aria-label={label}
    >
      <span className="compact-node-info-content">{children}</span>
    </div>
  );
}

function CompactInfoRow({
  icon,
  label,
  value,
  unit,
  color,
  iconColor,
  title,
}: {
  icon: ReactNode;
  label?: string;
  value: string;
  unit?: string;
  color?: string;
  iconColor?: string;
  title?: string;
}) {
  const style = color ? ({ "--compact-info-row-color": color } as CSSProperties) : undefined;

  return (
    <span className="compact-node-info-row" style={style} title={title} aria-label={title ? `${title} ${value}` : undefined}>
      <span className="compact-node-info-row-label">
        {/* 图标单独上色（上行/下行色），标签文字保持中性，与大卡一致。 */}
        <span style={iconColor ? { color: iconColor, display: "inline-flex" } : undefined}>
          {icon}
        </span>
        {label && <span>{label}</span>}
      </span>
      <strong className="compact-node-info-row-value tabular">
        <AnimatedValue text={value} />
        {unit && <small>{unit}</small>}
      </strong>
    </span>
  );
}

function HealthBars({
  buckets,
  max,
  kind,
}: {
  buckets: PingOverviewBucket[];
  max: number;
  kind: "latency" | "loss";
}) {
  const safeMax = Math.max(1, max);
  // Doraemon 定制：延迟/丢包柱子色标来自主题设置「延迟柱子配色」/「丢包柱子配色」。
  const { latencyBarStops, lossBarStops, timeoutBarColor } = useThemeSettings();
  const bars = buckets; // 桶数已按设置（小视图上限 16）建好，不再截断。
  const containerRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const activeIndex = hoveredIndex ?? selectedIndex;
  const activeBucket = activeIndex == null ? null : bars[activeIndex] ?? null;

  const focusedIndex = selectedIndex ?? (bars.length > 0 ? bars.length - 1 : 0);

  const selectAndFocus = (next: number) => {
    if (bars.length === 0) return;
    const target = Math.max(0, Math.min(bars.length - 1, next));
    setSelectedIndex(target);
    barRefs.current[target]?.focus();
  };

  const handleBarKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectAndFocus(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      selectAndFocus(index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectAndFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectAndFocus(bars.length - 1);
    }
  };

  return (
    <div
      ref={containerRef}
      className="compact-node-health-bars"
      style={{ gridTemplateColumns: `repeat(${Math.max(1, bars.length)}, minmax(0, 7px))` }}
      data-kind={kind}
      role="group"
      aria-label={`${kind === "latency" ? "延迟" : "丢包"}历史`}
      onMouseLeave={() => setHoveredIndex(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setHoveredIndex(null);
          setSelectedIndex(null);
        }
      }}
    >
      {/* Doraemon 定制：与大卡同一个 参考站 两行 tooltip，
          不再挂原生 title，避免双 tooltip。 */}
      {activeBucket && activeIndex != null && (
        <PingBucketTooltip
          bucket={activeBucket}
          kind={kind}
          anchorLeft={`calc(50% + ${(activeIndex - (bars.length - 1) / 2) * 9}px)`} // 9px=7px柱+2px间距，柱带居中定宽
        />
      )}
      {bars.map((bucket, index) => {
        const hasSamples = bucket.total > 0;
        const latencyValue = bucket.value ?? 0;
        const lossValue = bucket.loss ?? 0;
        // 纯超时（有样本全失败）算 active 并用深红，与无样本浅灰区分。
        const timeout = kind === "latency" && bucket.value == null && hasSamples;
        const active = kind === "latency" ? bucket.value != null || timeout : hasSamples;
        // Doraemon 定制：柱高统一 14px（参考站 样式），只靠颜色编码。
        void safeMax;
        const height = "14px";
        const color = timeout
          ? timeoutBarColor
          : active
            ? kind === "latency"
              ? latencyBarColor(latencyValue, latencyBarStops)
              : lossBarColor(lossValue, lossBarStops, timeoutBarColor)
            : "var(--progress-bg)";
        const style = {
          "--compact-health-height": height,
          "--compact-health-color": color,
          opacity: active ? 0.94 : 0.42,
        } as CSSProperties;
        const tooltip = formatHealthBucketTooltip(bucket, kind);

        return (
          <button
            key={`${bucket.index}-${index}`}
            ref={(el) => {
              barRefs.current[index] = el;
            }}
            type="button"
            className="compact-node-health-bar"
            style={style}
            data-selected={selectedIndex === index ? "true" : "false"}
            tabIndex={index === focusedIndex ? 0 : -1}
            aria-label={tooltip}
            onMouseEnter={() => setHoveredIndex(index)}
            onClick={() => setSelectedIndex(index)}
            onKeyDown={(e) => handleBarKeyDown(e, index)}
          />
        );
      })}
    </div>
  );
}

function CompactHealthItem({
  icon,
  label,
  value,
  unit,
  color,
  title,
  children,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  color: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="compact-node-health-item">
      <div className="compact-node-health-head">
        <span className="compact-node-health-label">
          {icon}
          {label}
        </span>
        <strong className="compact-node-health-value tabular" style={{ color }} title={title}>
          {value}
          {unit && <small>{unit}</small>}
        </strong>
      </div>
      {children}
    </div>
  );
}

const CompactNodeHeader = memo(function CompactNodeHeader({
  node,
  osName,
  isOffline,
  lastSeen,
}: {
  node: CompactNode;
  osName: string;
  isOffline: boolean;
  lastSeen: string | null;
}) {
  const detailLabels = nodeDetailLinkLabels(node.name, osName, {
    offline: isOffline,
    lastSeen,
  });
  return (
    <header className="compact-node-header">
      <div className="compact-node-title-wrap">
        <div className="compact-node-title-row">
          {/* Doraemon 定制：小视图标题行状态点与大卡一致，绿在线/红离线。 */}
          <span
            className="server-status-dot"
            data-online={isOffline ? "false" : "true"}
            title={isOffline ? "离线" : "在线"}
            aria-hidden
          />
          <Flag region={node.region} size={15} />
          <Link
            to={`/instance/${encodeURIComponent(node.uuid)}`}
            className="compact-node-title"
            title={node.name}
            aria-label={`${node.name}${isOffline ? "，离线" : ""}`}
          >
            {node.name}
          </Link>
        </div>
        {/* Doraemon 定制：首页卡片不显示系统型号行，详情页保留。 */}
      </div>
      <div className="compact-node-actions">
        <Link
          to={`/instance/${encodeURIComponent(node.uuid)}`}
          className="compact-node-detail-link"
          title={detailLabels.title}
          aria-label={detailLabels.ariaLabel}
        >
          <OsLogo value={node.os} size={15} />
        </Link>
      </div>
    </header>
  );
}, (prev, next) =>
  // v1.0.45 性能：头部静态信息不变时跳过。
  prev.osName === next.osName && prev.isOffline === next.isOffline &&
  prev.lastSeen === next.lastSeen && prev.node.uuid === next.node.uuid &&
  prev.node.name === next.node.name && prev.node.region === next.node.region &&
  prev.node.os === next.node.os);

const CompactNodeChips = memo(function CompactNodeChips({
  subtitle,
  tags,
  ipv4,
  ipv6,
  ipv4Blocked,
  onlineBadge,
  renewalPrice,
  isOffline,
}: {
  subtitle: string;
  tags: CompactTag[];
  ipv4?: string | null;
  ipv6?: string | null;
  ipv4Blocked: boolean;
  onlineBadge: string | null;
  renewalPrice: string | null;
  isOffline: boolean;
}) {
  // Doraemon 定制：小视图标签行与大卡统一——在线天数最前，然后分组、
  // IPv4/IPv6、价格/免费胶囊（免费绿、收费灰），标签在后；不再把在线
  // 天数塞进流量条、价格塞进到期块。
  // 离线卡只留分组+标签：在线天数、IPv4/IPv6、价格/免费直接不渲染、
  // 不占位，分组+标签自动顶到行首，不留淡化占位；在线卡不动。
  // 全空时整行不渲染：行高固定 24px，空渲染会在名称下方留出一行空白。
  if (isOffline) {
    if (!subtitle && tags.length === 0) return null;
  } else if (!subtitle && tags.length === 0 && !ipv4 && !ipv6 && !onlineBadge && !renewalPrice) return null;
  // 完整 tag 列表挂在 lane 的 tooltip 上;chip 不带自己的 title,hover 会穿透到 lane 上 ——
  // 被裁剪 lane 折行挤出去的 tag 就靠这个保持可见,不用显示"+N"角标。
  const tagTitle = joinTagTitle(tags);

  return (
    <div className="compact-node-chip-row">
      {!isOffline && onlineBadge && (
        <span className="server-card-uptime-badge">{onlineBadge}</span>
      )}
      {subtitle && (
        <span className="compact-node-subtitle" title={subtitle}>
          {subtitle}
        </span>
      )}
      {!isOffline && <IpStackBadges ipv4={ipv4} ipv6={ipv6} ipv4Blocked={ipv4Blocked} />}
      {!isOffline && renewalPrice && (
        <span
          className={renewalPrice === "免费" ? "dstatus-price-chip is-free" : "dstatus-price-chip"}
          title={`续费价格 ${renewalPrice}`}
        >
          {renewalPrice}
        </span>
      )}
      {tags.length > 0 && (
        <div className="compact-node-tag-lane" title={tagTitle}>
          {tags.map((tag, index) => (
            <span
              key={`${tag.label}-${index}`}
              className="compact-node-tag"
              data-tag={tag.color}
            >
              {tag.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：胶囊行内容不变时跳过。
  prev.subtitle === next.subtitle && prev.ipv4 === next.ipv4 && prev.ipv6 === next.ipv6 && prev.ipv4Blocked === next.ipv4Blocked &&
  prev.onlineBadge === next.onlineBadge && prev.renewalPrice === next.renewalPrice &&
  prev.isOffline === next.isOffline && prev.tags.length === next.tags.length && prev.tags.every((t,i)=>t.label===next.tags[i].label && t.color===next.tags[i].color));

// Doraemon 定制：紧凑卡指标跟大卡/mini 一样——CPU/内存/硬盘/流量 2×2，
// 百分比一位小数，副信息分别为负载三值/容量/容量/已用上限，普通文字色；
// 条色接同一套配色变量、达到变红阈值（默认 ≥90%，主题设置可改）统一红色（metricBarPaint）。
const CompactNodeVitals = memo(function CompactNodeVitals({
  node,
  traffic,
}: {
  node: CompactNode;
  traffic: TrafficDisplay;
}) {
  const unlimited = traffic.unlimited;
  return (
    <div className="compact-node-vitals">
      <CompactGauge
        icon={<Cpu size={12} />}
        label="CPU"
        value={`${formatNumber(node.cpuPct)}%`}
        detail={`${formatNumber(node.load1)}, ${formatNumber(node.load5)}, ${formatNumber(node.load15)}`}
        fraction={node.cpuPct / 100}
        color="var(--progress-cpu)"
      />
      <CompactGauge
        icon={<MemoryStick size={12} />}
        label="内存"
        value={`${formatNumber(node.ramPct)}%`}
        detail={formatCapacityPair(node.ramUsed, node.ramTotal)}
        fraction={node.ramPct / 100}
        color="var(--progress-memory)"
      />
      <CompactGauge
        icon={<HardDrive size={12} />}
        label="硬盘"
        value={`${formatNumber(node.diskPct)}%`}
        detail={formatCapacityPair(node.diskUsed, node.diskTotal)}
        fraction={node.diskPct / 100}
        color="var(--progress-disk)"
      />
      <CompactGauge
        icon={<Database size={12} />}
        label="流量"
        labelNote={traffic.typeShortLabel || undefined}
        labelNoteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}
        value={unlimited ? UNLIMITED_TRAFFIC_SYMBOL : `${formatNumber((traffic.fraction * 100))}%`}
        valueTitle={unlimited ? UNLIMITED_TRAFFIC_LABEL : undefined}
        detail={traffic.detail}
        detailTitle={unlimited ? `${traffic.detail} · ${UNLIMITED_TRAFFIC_LABEL}` : undefined}
        fraction={traffic.fraction}
        color="var(--status-success)"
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

const CompactNodeInfoStrip = memo(function CompactNodeInfoStrip({
  node,
  upRate,
  downRate,
  showSpeed,
  showTrafficTotal,
  showBilling,
  expire,
  expireColor,
}: {
  node: CompactNode;
  upRate: ByteRateDisplay;
  downRate: ByteRateDisplay;
  showSpeed: boolean;
  showTrafficTotal: boolean;
  showBilling: boolean;
  expire: CompactExpire;
  expireColor: string;
}) {
  // 本日流量合计来自首页批量查询 context（与详情页同口径），无采样/加载中占位。
  const todayTotal = useTodayTrafficTotal(node.uuid);
  // Doraemon 定制：小视图三块与大卡完全同一套指标、标签、数值口径，只尺寸
  // 缩小——网速上/下行、流量出站/入站、到期/本日；连接数不再单独成块，
  // 改与大卡一样是延迟区上方一行「TCP 连接/UDP 连接」；价格/免费移标签行，
  // 不再出现「长期/免费」块和重复的流量条。显隐弹性与大卡一致：显示几块
  // 等分几列（1 整行/2 各半/3 各三分之一），全关整段不渲染。
  const infoTileCount =
    (showSpeed ? 1 : 0) +
    (showTrafficTotal ? 1 : 0) +
    (showBilling ? 1 : 0);
  if (infoTileCount === 0) return null;

  return (
    <div
      className="compact-node-info-strip"
      data-block-count={infoTileCount}
      style={{ "--compact-info-columns": infoTileCount } as CSSProperties}
    >
      {showSpeed && (
      <CompactInfoTile
        label="实时速率"
        color="var(--progress-cpu)"
      >
        <CompactInfoRow
          icon={<ArrowUp size={12} strokeWidth={2.4} />}
          value={upRate.value}
          unit={upRate.unit}
          color={speedRateColor(upRate.unit)}
          iconColor="var(--traffic-up)"
        />
        <CompactInfoRow
          icon={<ArrowDown size={12} strokeWidth={2.4} />}
          value={downRate.value}
          unit={downRate.unit}
          color={speedRateColor(downRate.unit)}
          iconColor="var(--traffic-down)"
        />
      </CompactInfoTile>
      )}
      {showTrafficTotal && (
        <CompactInfoTile
          label="累计流量"
          color="var(--text-primary)"
        >
          <CompactInfoRow
            icon={<ArrowUpFromLine size={12} strokeWidth={2} />}
            title="出站"
            value={formatBytes(node.trafficUp)}
            iconColor="var(--traffic-up)"
          />
          <CompactInfoRow
            icon={<ArrowDownToLine size={12} strokeWidth={2} />}
            title="入站"
            value={formatBytes(node.trafficDown)}
            iconColor="var(--traffic-down)"
          />
        </CompactInfoTile>
      )}
      {showBilling && (
        <CompactInfoTile
          label="到期本日"
          color="var(--status-success)"
        >
          <CompactInfoRow
            icon={<Calendar size={12} strokeWidth={2} />}
            label="到期"
            title={expire.title}
            value={`${expire.value}${expire.unit}`}
            color={expireColor}
          />
          <CompactInfoRow
            icon={<CalendarClock size={12} strokeWidth={2} />}
            label="本日"
            title="本日流量"
            value={todayTotal == null ? "—" : formatBytes(todayTotal)}
          />
        </CompactInfoTile>
      )}
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：整段按显示值比较。
  prev.upRate.value === next.upRate.value && prev.upRate.unit === next.upRate.unit &&
  prev.downRate.value === next.downRate.value && prev.downRate.unit === next.downRate.unit &&
  prev.showSpeed === next.showSpeed && prev.showTrafficTotal === next.showTrafficTotal &&
  prev.showBilling === next.showBilling &&
  formatBytes(prev.node.trafficUp) === formatBytes(next.node.trafficUp) &&
  formatBytes(prev.node.trafficDown) === formatBytes(next.node.trafficDown) &&
  prev.expire.value === next.expire.value && prev.expire.unit === next.expire.unit &&
  prev.expireColor === next.expireColor);

// memo:每个 prop 都源自 ping,在父卡片每 ~1s 指标 tick 重渲染时引用稳定(ping 数据
// ~60s 才刷新一次),所以在 ping 数据真正变化前,跳过重渲染 latency/loss HealthBars
// 这棵子树 —— 它是每 tick DOM 开销的大头。
const CompactNodeHealth = memo(function CompactNodeHealth({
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
  // 已绑定但无样本时显示"无样本",未绑定时显示"未配置" —— 见 pingEmptyLabels。
  const { text: emptyText } = pingEmptyLabels(hasHomepagePingBinding);
  const hourStatsTitle = formatPingHourStatsTitle(ping);
  return (
    <>
      {hasHomepagePingBinding && (
        <>
          {pingSeries.length > 1 && (
            <div className="compact-node-ping-tabs">
              <PingTaskTabs
                view="compact"
                series={pingSeries}
                activeIndex={activePingIndex}
                onSelect={onSelectPing}
                size="small"
              />
            </div>
          )}
          <div className="compact-node-bottom">
            <CompactHealthItem
              icon={<Clock3 size={12} />}
              label="延迟"
              value={ping.lastValue != null ? formatNumber(ping.lastValue) : emptyText}
              unit={ping.lastValue != null ? "ms" : undefined}
              color={latencyColor}
              title={hourStatsTitle ?? undefined}
            >
              <HealthBars buckets={pingBuckets} max={ping.max} kind="latency" />
            </CompactHealthItem>
            <CompactHealthItem
              icon={<Unplug size={12} />}
              label="丢包"
              value={ping.loss != null ? formatNumber(ping.loss) : hasHomepagePingBinding ? "-- 无样本" : emptyText}
              unit={ping.loss != null ? "%" : undefined}
              color={lossColor}
            >
              <HealthBars buckets={pingBuckets} max={1} kind="loss" />
            </CompactHealthItem>
          </div>
        </>
      )}
      {/* 小卡不放标题行，只画条：上报率与说明都在 tooltip 里，省下约 18px。
          无数据时组件自己返回 null，这里不必再判一次。 */}
      <NodeHistoryStrip history={history} redrawKey={redrawKey} height={14} />
    </>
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

export const CompactNodeCard = memo(function CompactNodeCard({
  uuid,
  live = true,
}: {
  uuid: string;
  live?: boolean;
}) {
  const themeSettings = useThemeSettings();
  // 桶数跟随设置，小视图上限 16 保柱宽真 7px。
  const model = useNodeCardModel(uuid, Math.min(themeSettings.pingBarBucketCount, PING_BAR_COUNT_COMPACT_MAX), live);
  const redrawKey = useCanvasRedrawKey();
  // 多任务时选中的任务序号。任务数变化(改绑定)后可能越界,取用处再夹一次。
  const [activePingIndex, setActivePingIndex] = useState(0);
  // 骨架分支之前调用(hook 数量恒定):数据未就位时传 null,不会播闪烁。
  const statusFlash = useNodeStatusFlash(
    model.node ? model.node.online : null,
    model.attention,
  );

  if (!model.node) {
    return (
      <div className="compact-node-card skeleton-compact" aria-busy>
        <div className="skeleton-compact-header">
          <div className="skeleton-compact-title">
            <span className="skeleton-block" style={{ width: "55%", height: 15 }} />
            <span className="skeleton-block" style={{ width: "80%", height: 11 }} />
          </div>
          <span className="skeleton-block" style={{ width: 30, height: 30, borderRadius: 8 }} />
        </div>
        <div className="skeleton-compact-chips">
          <span className="skeleton-block" style={{ width: 64, height: 22, borderRadius: 7 }} />
          <span className="skeleton-block" style={{ width: 44, height: 22, borderRadius: 8 }} />
        </div>
        <div className="skeleton-compact-vitals">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton-compact-gauge">
              <span className="skeleton-block" style={{ width: "70%", height: 11 }} />
              <span className="skeleton-block" style={{ width: "100%", height: 7, borderRadius: 4 }} />
            </div>
          ))}
        </div>
        <div className="skeleton-compact-strip">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="skeleton-compact-strip-tile">
              <span className="skeleton-block" style={{ width: "80%", height: 10 }} />
              <span className="skeleton-block" style={{ width: "60%", height: 10 }} />
            </div>
          ))}
        </div>
        <div className="skeleton-compact-bottom">
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="skeleton-compact-health">
              <span className="skeleton-block" style={{ width: "65%", height: 11 }} />
              <span className="skeleton-block" style={{ width: "100%", height: 13, borderRadius: 4 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const {
    node,
    traffic,
    pingSeries,
    compactFooterTags: footerTags,
    subtitle,
    renewalPrice,
    expire,
    expireColor,
    uptime,
    upRate,
    downRate,
    isOffline,
    hasHomepagePingBinding,
    osName,
    attention,
    history,
    ipv4Blocked,
  } = model;
  const pingIndex = Math.min(activePingIndex, pingSeries.length - 1);
  const { ping, buckets: pingBuckets, latencyColor, lossColor } = pingSeries[pingIndex];
  const showSpeed = themeSettings.isReady && themeSettings.showSpeedBlock;
  const showTrafficTotal =
    themeSettings.isReady &&
    themeSettings.compactShowTrafficTotal &&
    themeSettings.showTrafficBlock;
  const showBilling =
    themeSettings.isReady &&
    themeSettings.compactShowBilling &&
    themeSettings.showBillingBlock;
  const showUptime = themeSettings.isReady && themeSettings.compactShowUptime;
  const showConnections = themeSettings.isReady && themeSettings.showConnections;
  // Doraemon 定制：在线徽章文案与大卡同一口径（在线 X天/离线 时间），
  // compactShowUptime 只控制在线徽章显隐。
  const onlineBadge = isOffline
    ? model.lastSeen
      ? `离线 ${model.lastSeen}`
      : null
    : showUptime
      ? `在线 ${uptime.value}${uptime.unit}`
      : null;

  return (
    // content-enter 只挂 article:骨架换成真实内容时 article 首次挂载,淡入一次;
    // 之后实时刷新不重建 article,不会重播。
    <article
      className={clsx("compact-node-card content-enter", isOffline && "is-offline", statusFlash.className)}
      onAnimationEnd={statusFlash.onAnimationEnd}
      {...attentionAttrs(attention)}
    >
      {isOffline && <OfflineOverlay offlineSince={model.offlineSince} />}
      <CompactNodeHeader
        node={node}
        osName={osName}
        isOffline={isOffline}
        lastSeen={model.lastSeen}
      />
      <AttentionReasons attention={attention} />
      <CompactNodeChips
        subtitle={subtitle}
        tags={footerTags}
        ipv4={node.ipv4}
        ipv6={node.ipv6}
        ipv4Blocked={ipv4Blocked}
        onlineBadge={onlineBadge}
        renewalPrice={renewalPrice}
        isOffline={isOffline}
      />
      <CompactNodeVitals node={node} traffic={traffic} />
      <CompactNodeInfoStrip
        node={node}
        upRate={upRate}
        downRate={downRate}
        showSpeed={showSpeed}
        showTrafficTotal={showTrafficTotal}
        showBilling={showBilling}
        expire={expire}
        expireColor={expireColor}
      />
      {(showConnections || hasHomepagePingBinding || history.slots.length > 0) && (
        // 整组吸底：连接行+三网+延迟/丢包+历史条同组，margin-top:auto 只写这一层。
        <div className="compact-node-tail">
          {/* Doraemon 定制：TCP/UDP 与大卡一样是延迟区上方一行，不再单独成块；
              连接数每秒变只重渲染这一行，健康区仍靠 memo 跳过 tick。 */}
          {showConnections && (
            <ConnectionsLine tcp={node.connectionsTcp} udp={node.connectionsUdp} />
          )}
          <CompactNodeHealth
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
