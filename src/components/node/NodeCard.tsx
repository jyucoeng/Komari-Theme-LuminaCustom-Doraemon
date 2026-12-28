import { memo, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Cpu,
  MemoryStick,
  HardDrive,
  ArrowDown,
  ArrowUp,
  Clock3,
  Unplug,
  Calendar,
  CalendarClock,
  History,
  Database,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "@/components/ui/icons";
import { useNodeCardModel, type NodePingSeries } from "@/hooks/useNodeCardModel";
import { useNodeStatusFlash } from "@/hooks/useNodeStatusFlash";
import { useCanvasRedrawKey } from "@/hooks/useMetricColors";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTodayTrafficTotal } from "@/hooks/useTodayTrafficStats";
import { PING_BAR_COUNT_COMPACT_MAX } from "./nodeCardShared";
import { formatBytes, formatCapacityPair, formatNumber } from "@/utils/format";
import { Flag } from "@/components/ui/Flag";
import { OsLogo } from "@/components/ui/OsLogo";
import { MetricBar } from "./MetricBar";
import { LatencyBars } from "./LatencyBars";
import { PingTaskTabs } from "./PingTaskTabs";
import { ConnectionsLine } from "./ConnectionsLine";
import { NodeHistoryStrip } from "./NodeHistoryStrip";
import { QualityBars } from "./QualityBars";
import {
  joinTagTitle,
  nodeDetailLinkLabels,
  pingEmptyLabels,
  pingDisplayEqual,
  pingSeriesDisplayEqual,
} from "./nodeCardShared";
import { IpStackBadges } from "./IpStackBadges";
import { formatPingHourStatsTitle } from "./pingBucketText";
import { PingBucketTooltip, pingBucketAnchorPercent } from "./PingBucketTooltip";
import { OfflineOverlay } from "./OfflineOverlay";
import { formatReportedPercent } from "@/utils/nodeHistory";
import { speedRateColor } from "@/utils/metricTone";
import { attentionAttrs } from "@/utils/nodeAttention";
import { AttentionReasons } from "./AttentionReasons";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
import { UNLIMITED_TRAFFIC_LABEL, UNLIMITED_TRAFFIC_SYMBOL, type TrafficDisplay } from "@/utils/traffic";import { clsx } from "clsx";
import type { NodeInfo, NodeMetrics, PingOverviewBucket, PingOverviewItem } from "@/types/komari";
import type { ByteRateDisplay } from "@/utils/format";
import { NodeCardSkeleton } from "./NodeCardSkeleton";

type NodeCardNode = NodeInfo & NodeMetrics;
type DisplayStat = { value: string; unit: string };
type DisplayTag = { label: string; color: string };

export const NodeCard = memo(function NodeCard({
  uuid,
  live = true,
}: {
  uuid: string;
  live?: boolean;
}) {
  // 外观或自定义配色变化时重绘 canvas 进度条（含离线静态卡）。
  const redrawKey = useCanvasRedrawKey();
  const navigate = useNavigate();
  const themeSettings = useThemeSettings();
  // 桶数跟随设置；手机大卡半块窄，上限 16 保柱宽真 7px。
  const isMobileCard = useMediaQuery("(max-width: 720px)");
  const model = useNodeCardModel(
    uuid,
    isMobileCard
      ? Math.min(themeSettings.pingBarBucketCount, PING_BAR_COUNT_COMPACT_MAX)
      : themeSettings.pingBarBucketCount,
    live,
  );
  const [hoveredLatencyIndex, setHoveredLatencyIndex] = useState<number | null>(null);
  const [hoveredLossIndex, setHoveredLossIndex] = useState<number | null>(null);
  // 多任务时选中的任务序号。任务数变化(改绑定)后可能越界,取用处再夹一次。
  const [activePingIndex, setActivePingIndex] = useState(0);
  // 骨架分支之前调用(hook 数量恒定):数据未就位时传 null,不会播闪烁。
  const statusFlash = useNodeStatusFlash(
    model.node ? model.node.online : null,
    model.attention,
  );

  if (!model.node) return <NodeCardSkeleton />;

  const {
    node,
    traffic,
    pingSeries,
    footerTags,
    subtitle,
    expire,
    expireColor,
    uptime,
    renewalPrice,
    upRate,
    downRate,
    hasHomepagePingBinding,
    isOffline,
    osName,
    attention,
    history,
    ipv4Blocked,
  } = model;
  const showConnections = themeSettings.isReady && themeSettings.showConnections;
  const pingIndex = Math.min(activePingIndex, pingSeries.length - 1);
  const { ping, buckets: pingBuckets, latencyColor, lossColor } = pingSeries[pingIndex];
  const hoveredLatencyBucket =
    hoveredLatencyIndex != null ? (pingBuckets[hoveredLatencyIndex] ?? null) : null;
  const hoveredLossBucket =
    hoveredLossIndex != null ? (pingBuckets[hoveredLossIndex] ?? null) : null;

  return (
    // content-enter 只挂 article:骨架换成真实内容时 article 首次挂载,淡入一次;
    // 之后实时刷新不重建 article,不会重播。
    <article
      className={clsx("server-card content-enter", isOffline && "is-offline", statusFlash.className)}
      onAnimationEnd={statusFlash.onAnimationEnd}
      {...attentionAttrs(attention)}
      // Doraemon 定制（参考站 卡片）：整卡可点进详情；点到链接/按钮（三网胶囊等）不拦截。
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a, button")) return;
        navigate(`/instance/${encodeURIComponent(node.uuid)}`);
      }}
    >
      {isOffline && <OfflineOverlay offlineSince={model.offlineSince} />}
      <div className="server-card-content">
        <NodeCardHeader
          node={node}
          subtitle={subtitle}
          osName={osName}
          isOffline={isOffline}
          lastSeen={model.lastSeen}
          uptime={uptime}
          renewalPrice={renewalPrice}
          ipv4Blocked={ipv4Blocked}
        />
        <AttentionReasons attention={attention} />

        <div className="server-card-stack">
          <NodeMetricSection node={node} traffic={traffic} />

          <NodeSpeedSection
            node={node}
            upRate={upRate}
            downRate={downRate}
            expire={expire}
            expireColor={expireColor}
          />

          {/* Doraemon 定制：TCP/UDP 连接行收进下方延迟毛玻璃块内（块顶一行），
              不再单独挂在块外；可在主题设置「显示 TCP/UDP 连接行」
              （showConnections）控制显隐，关闭只隐藏这一行，延迟/丢包保留。
              外层 glass 包裹连接行+延迟区，连接数每秒变只重渲染这一行，
              延迟区仍靠 memo 跳过 tick。无 Ping 绑定时块内只剩连接行，不丢数据。 */}
          {(showConnections || hasHomepagePingBinding) && (
            <div className="card-metric-section card-metric-divided server-health-glass">
              {showConnections && (
                <ConnectionsLine tcp={node.connectionsTcp} udp={node.connectionsUdp} />
              )}
              {hasHomepagePingBinding && (
                <NodeHealthSection
                  ping={ping}
                  pingBuckets={pingBuckets}
                  pingSeries={pingSeries}
                  activePingIndex={pingIndex}
                  onSelectPing={setActivePingIndex}
                  redrawKey={redrawKey}
                  hasHomepagePingBinding={hasHomepagePingBinding}
                  latencyColor={latencyColor}
                  lossColor={lossColor}
                  hoveredLatencyBucket={hoveredLatencyBucket}
                  hoveredLossBucket={hoveredLossBucket}
                  hoveredLatencyIndex={hoveredLatencyIndex}
                  hoveredLossIndex={hoveredLossIndex}
                  onLatencyHover={setHoveredLatencyIndex}
                  onLossHover={setHoveredLossIndex}
                />
              )}
            </div>
          )}

          {history.slots.length > 0 && (
            <div className="card-metric-section card-metric-divided server-history-section">
              <div className="server-history-head">
                <div className="server-health-label">
                  <History size={13} strokeWidth={2} />
                  {/* 一条上叠了两件事：柱子是 CPU，右侧百分比是上报率。
                      标题不点名 CPU 的话，一条橙色的带子旁边写着「上报 100%」会让人费解。 */}
                  <span>近 24 小时 CPU</span>
                </div>
                <span className="server-history-ratio tabular">
                  {formatReportedPercent(history)}
                </span>
              </div>
              <NodeHistoryStrip history={history} redrawKey={redrawKey} />
            </div>
          )}
        </div>

        <NodeCardFooter footerTags={footerTags} />
      </div>
    </article>
  );
});

const NodeCardHeader = memo(function NodeCardHeader({
  node,
  subtitle,
  osName,
  isOffline,
  lastSeen,
  uptime,
  renewalPrice,
  ipv4Blocked,
}: {
  node: NodeCardNode;
  subtitle: string;
  osName: string;
  isOffline: boolean;
  lastSeen: string | null;
  uptime: DisplayStat;
  renewalPrice: string | null;
  ipv4Blocked: boolean;
}) {
  const detailLabels = nodeDetailLinkLabels(node.name, osName, {
    offline: isOffline,
    lastSeen,
  });
  return (
    <header className="server-card-header">
      <div className="server-card-title-block">
        <div className="server-card-title-row">
          {/* Doraemon 定制（参考站 卡片）：标题行状态点，绿在线/红离线。 */}
          <span
            className="server-status-dot"
            data-online={isOffline ? "false" : "true"}
            title={isOffline ? "离线" : "在线"}
            aria-hidden
          />
          {/* Doraemon 定制：国旗移到节点名前（状态点→国旗→名称），右上角只留系统图标。 */}
          <Flag region={node.region} size={20} />
          <Link
            to={`/instance/${encodeURIComponent(node.uuid)}`}
            className="server-card-title-link"
            title={node.name}
            aria-label={`${node.name}${isOffline ? "，离线" : ""}`}
          >
            {node.name}
          </Link>
          <span className="server-card-title-icons">
            <Link
              to={`/instance/${encodeURIComponent(node.uuid)}`}
              className="server-card-detail-link"
              title={detailLabels.title}
              aria-label={detailLabels.ariaLabel}
            >
              {/* v1.0.67：OS 图标与国旗同高（20px）。 */}
              <OsLogo value={node.os} size={20} />
            </Link>
          </span>
        </div>
        {/* Doraemon 定制：离线卡胶囊行只留分组——在线天数、IPv4/IPv6、
            价格/免费离线时直接不渲染、不占位，分组自动顶到行首（标签行
            在卡片底部照常清晰）；无分组时整行不渲染，不留空白行。
            在线卡顺序不变：在线天数最前，然后分组、IPv4/IPv6、价格/免费。 */}
        {(!isOffline || subtitle) && (
          <div className="server-card-subtitle-row">
            {!isOffline && (
              <span className="server-card-uptime-badge">
                {lastSeen ? `离线 ${lastSeen}` : `在线 ${uptime.value}${uptime.unit}`}
              </span>
            )}
            {subtitle && (
              <span className="server-card-subtitle" title={subtitle}>
                {subtitle}
              </span>
            )}
            {!isOffline && <IpStackBadges ipv4={node.ipv4} ipv6={node.ipv6} ipv4Blocked={ipv4Blocked} />}
            {/* Doraemon 定制：价格/免费浅灰胶囊，不再放卡片底部；
                底部标签行只留标签。 */}
            {!isOffline && renewalPrice && <PriceBadge renewalPrice={renewalPrice} />}
            {/* Doraemon 定制：首页卡片不显示系统型号行（Ubuntu·amd64·内核），详情页保留。 */}
          </div>
        )}
      </div>
    </header>
  );
}, (prev, next) =>
  // v1.0.43 性能：头部只显示静态信息+在线天数，node 对象每 tick 换引用
  // 不应带动整头重渲染；按实际显示字段比较。
  prev.subtitle === next.subtitle &&
  prev.osName === next.osName &&
  prev.isOffline === next.isOffline &&
  prev.lastSeen === next.lastSeen &&
  prev.renewalPrice === next.renewalPrice &&
  prev.ipv4Blocked === next.ipv4Blocked &&
  prev.uptime.value === next.uptime.value &&
  prev.uptime.unit === next.uptime.unit &&
  prev.node.uuid === next.node.uuid &&
  prev.node.name === next.node.name &&
  prev.node.region === next.node.region &&
  prev.node.os === next.node.os &&
  prev.node.ipv4 === next.node.ipv4 &&
  prev.node.ipv6 === next.node.ipv6);

const NodeMetricSection = memo(function NodeMetricSection({
  node,
  traffic,
}: {
  node: NodeCardNode;
  traffic: TrafficDisplay;
}) {
  // Doraemon 定制：CPU/内存/硬盘/流量 2×2 连续条。条子颜色接「配色」设置
  // （--progress-cpu/memory/disk 由 useMetricColorsSync 写到 <html>，留空用
  // tokens.css 浅/深默认），与紧凑/迷你/列表卡同一套变量；此前大卡写死统一
  // 绿色，配色设置在大卡上看不到效果。流量条没有对应配色项，保持绿色；
  // CPU 下的 load 三值不用负载配色，与其它副信息一样走普通文字色；
  // 进度条达到变红阈值（默认 ≥90%，主题设置「配色」可改）统一红色（metricBarPaint）。Swap 大卡没有
  // 单独一行，其配色在列表视图 Swap 列生效。
  const unlimited = traffic.unlimited;
  return (
    <div className="card-metric-section server-metric-grid">
      <MetricBar
        icon={<Cpu size={13} strokeWidth={2} />}
        label="CPU"
        valueText={formatNumber(node.cpuPct)}
        unit="%"
        detailText={`${formatNumber(node.load1)}, ${formatNumber(node.load5)}, ${formatNumber(node.load15)}`}
        fraction={node.cpuPct / 100}
        paint="var(--progress-cpu)"
      />
      <MetricBar
        icon={<MemoryStick size={13} strokeWidth={2} />}
        label="内存"
        valueText={formatNumber(node.ramPct)}
        unit="%"
        detailText={formatCapacityPair(node.ramUsed, node.ramTotal)}
        fraction={node.ramPct / 100}
        paint="var(--progress-memory)"
      />
      <MetricBar
        icon={<HardDrive size={13} strokeWidth={2} />}
        label="硬盘"
        valueText={formatNumber(node.diskPct)}
        unit="%"
        detailText={formatCapacityPair(node.diskUsed, node.diskTotal)}
        fraction={node.diskPct / 100}
        paint="var(--progress-disk)"
      />
      <MetricBar
        icon={<Database size={13} strokeWidth={2} />}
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
  // v1.0.45 性能：整段按显示值比较（2 位小数/容量文本/18 段量化），
  // node 对象每 tick 换引用不再带动四条指标重建 JSX。
  formatNumber(prev.node.cpuPct) === formatNumber(next.node.cpuPct) &&
  formatNumber(prev.node.load1) === formatNumber(next.node.load1) &&
  formatNumber(prev.node.load5) === formatNumber(next.node.load5) &&
  formatNumber(prev.node.load15) === formatNumber(next.node.load15) &&
  formatNumber(prev.node.ramPct) === formatNumber(next.node.ramPct) &&
  formatCapacityPair(prev.node.ramUsed, prev.node.ramTotal) ===
    formatCapacityPair(next.node.ramUsed, next.node.ramTotal) &&
  formatNumber(prev.node.diskPct) === formatNumber(next.node.diskPct) &&
  formatCapacityPair(prev.node.diskUsed, prev.node.diskTotal) ===
    formatCapacityPair(next.node.diskUsed, next.node.diskTotal) &&
  prev.traffic.unlimited === next.traffic.unlimited &&
  prev.traffic.detail === next.traffic.detail &&
  prev.traffic.typeShortLabel === next.traffic.typeShortLabel &&
  formatNumber((prev.traffic.fraction * 100)) === formatNumber((next.traffic.fraction * 100)));

// Doraemon 定制：网速三列一段——上/下行、累计出/入、到期/本日流量，
 // 三块均可在主题设置单独显隐（showSpeedBlock/showTrafficBlock/showBillingBlock），
// 隐藏后剩余块等分铺满整行（1 块整行、2 块各半、3 块各三分之一，
// data-block-count 供 CSS 做块内弹性排布），三块全关则整段不渲染；
// 去掉大字网速、点阵条与独立配额段。颜色接「配色」设置：速率数字按
// 速度四档（超低速/低速/高速/急速，与紧凑/迷你/列表卡一致），方向箭头与
// 出站/入站图标用上行/下行色（--traffic-up/down）。
const NodeSpeedSection = memo(function NodeSpeedSection({
  node,
  upRate,
  downRate,
  expire,
  expireColor,
}: {
  node: NodeCardNode;
  upRate: ByteRateDisplay;
  downRate: ByteRateDisplay;
  expire: DisplayStat & { title: string };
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
      className="card-metric-section server-speed-grid"
      data-block-count={visibleCount}
    >
      {showSpeed && (
      <div className="server-speed-col">
        <span style={{ color: speedRateColor(upRate.unit) }}>
          <span style={{ color: "var(--traffic-up)" }}>
            <ArrowUp size={12} strokeWidth={2.4} />
          </span>
          <AnimatedValue text={upRate.value} />
          {upRate.unit}
        </span>
        <span style={{ color: speedRateColor(downRate.unit) }}>
          <span style={{ color: "var(--traffic-down)" }}>
            <ArrowDown size={12} strokeWidth={2.4} />
          </span>
          <AnimatedValue text={downRate.value} />
          {downRate.unit}
        </span>
      </div>
      )}
      {showTraffic && (
      <div className="server-speed-col server-speed-total">
        {/* Doraemon 定制：出站/入站用上下箭头带横线图标，与右侧到期/本日图标对齐；
            图标用上行/下行配色，文字保持默认色。 */}
        <span title="出站" aria-label={`出站 ${formatBytes(node.trafficUp)}`}>
          <span style={{ color: "var(--traffic-up)" }}>
            <ArrowUpFromLine size={12} strokeWidth={2} />
          </span>
          {formatBytes(node.trafficUp)}
        </span>
        <span title="入站" aria-label={`入站 ${formatBytes(node.trafficDown)}`}>
          <span style={{ color: "var(--traffic-down)" }}>
            <ArrowDownToLine size={12} strokeWidth={2} />
          </span>
          {formatBytes(node.trafficDown)}
        </span>
      </div>
      )}
      {showBilling && (
      <div className="server-speed-col server-speed-total">
        {/* Doraemon 定制：到期/本日文字紧贴左边图标，数字顶到右边
            （手机到期块跨整行时不再整串挤在一边），与 mini/小视图一致。 */}
        <span className="server-billing-row" title={expire.title}>
          <span className="server-billing-label">
            <Calendar size={12} strokeWidth={2} /> 到期
          </span>
          <span style={{ color: expireColor }}>
            {expire.value}
            {expire.unit}
          </span>
        </span>
        <span
          className="server-billing-row"
          title="本日流量"
          aria-label={`本日流量 ${todayTotal == null ? "—" : formatBytes(todayTotal)}`}
        >
          <span className="server-billing-label">
            <CalendarClock size={12} strokeWidth={2} /> 本日
          </span>
          <span>{todayTotal == null ? "—" : formatBytes(todayTotal)}</span>
        </span>
      </div>
      )}
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：整段按显示值比较（速率文本/累计流量文本/到期）；
  // 本日合计走 context，变化时绕过 memo 比较器直接更新。
  prev.upRate.value === next.upRate.value &&
  prev.upRate.unit === next.upRate.unit &&
  prev.downRate.value === next.downRate.value &&
  prev.downRate.unit === next.downRate.unit &&
  formatBytes(prev.node.trafficUp) === formatBytes(next.node.trafficUp) &&
  formatBytes(prev.node.trafficDown) === formatBytes(next.node.trafficDown) &&
  prev.expire.value === next.expire.value &&
  prev.expire.unit === next.expire.unit &&
  prev.expireColor === next.expireColor);

// memo:父卡片每 ~1s 指标 tick 重渲染时,这里每个 prop 都是引用稳定的 —— ping 数据
// ~60s 才刷新一次,hover 状态只在指针交互时变,onHover 是稳定的 setState 引用 ——
// 所以 latency/loss 柱子这棵子树能跳过每个 tick 的工作。
const NodeHealthSection = memo(function NodeHealthSection({
  ping,
  pingBuckets,
  pingSeries,
  activePingIndex,
  onSelectPing,
  redrawKey,
  hasHomepagePingBinding,
  latencyColor,
  lossColor,
  hoveredLatencyBucket,
  hoveredLossBucket,
  hoveredLatencyIndex,
  hoveredLossIndex,
  onLatencyHover,
  onLossHover,
}: {
  ping: PingOverviewItem;
  pingBuckets: PingOverviewBucket[];
  pingSeries: NodePingSeries[];
  activePingIndex: number;
  onSelectPing: (index: number) => void;
  redrawKey: string;
  hasHomepagePingBinding: boolean;
  latencyColor: string;
  lossColor: string;
  hoveredLatencyBucket: PingOverviewBucket | null;
  hoveredLossBucket: PingOverviewBucket | null;
  hoveredLatencyIndex: number | null;
  hoveredLossIndex: number | null;
  onLatencyHover: (index: number | null) => void;
  onLossHover: (index: number | null) => void;
}) {
  const { title: emptyTitle, text: emptyText } = pingEmptyLabels(hasHomepagePingBinding);
  const hourStatsTitle = formatPingHourStatsTitle(ping);

  return (
    <div className="server-health-section">
      {pingSeries.length > 1 && (
        <div className="server-health-tabs">
          <PingTaskTabs
            view="large"
            series={pingSeries}
            activeIndex={activePingIndex}
            onSelect={onSelectPing}
          />
        </div>
      )}
      <div className="server-health-grid">
        <div className="server-health-block">
          <div className="server-health-head">
            <div className="server-health-label">
              <Clock3 size={13} strokeWidth={2} />
              <span>延迟</span>
            </div>
            <span
              className="server-health-value tabular"
              style={{ color: latencyColor }}
              title={hourStatsTitle ?? undefined}
            >
              {ping.lastValue != null ? (
                <>
                  {formatNumber(ping.lastValue)}
                  <span className="server-health-unit">ms</span>
                </>
              ) : (
                <span className="server-health-empty" title={emptyTitle}>
                  {emptyText}
                </span>
              )}
            </span>
          </div>
          <div className="server-health-chart-wrap">
            {hasHomepagePingBinding ? (
              <LatencyBars
                max={ping.max}
                buckets={pingBuckets}
                redrawKey={redrawKey}
                onHoverIndex={onLatencyHover}
              />
            ) : (
              <div className="server-health-placeholder">未配置首页 Ping</div>
            )}
            {/* Doraemon 定制：参考站 两行 tooltip，居中于 hover 柱上方。 */}
            {hoveredLatencyBucket && hoveredLatencyIndex != null && (
              <PingBucketTooltip
                bucket={hoveredLatencyBucket}
                kind="latency"
                anchorPercent={pingBucketAnchorPercent(
                  hoveredLatencyIndex,
                  pingBuckets.length,
                )}
              />
            )}
          </div>
        </div>
        <div className="server-health-block">
          <div className="server-health-head">
            <div className="server-health-label">
              <Unplug size={13} strokeWidth={2} />
              <span>丢包</span>
            </div>
            <span className="server-health-value tabular" style={{ color: lossColor }}>
              {ping.loss != null ? (
                <>
                  {formatNumber(ping.loss)}
                  <span className="server-health-unit">%</span>
                </>
              ) : (
                <span className="server-health-empty" title={emptyTitle}>
                  {hasHomepagePingBinding ? "-- 无样本" : emptyText}
                </span>
              )}
            </span>
          </div>
          <div className="server-health-chart-wrap">
            {hasHomepagePingBinding ? (
              <QualityBars
                buckets={pingBuckets}
                redrawKey={redrawKey}
                onHoverIndex={onLossHover}
              />
            ) : (
              <div className="server-health-placeholder">未配置首页 Ping</div>
            )}
            {hoveredLossBucket && hoveredLossIndex != null && (
              <PingBucketTooltip
                bucket={hoveredLossBucket}
                kind="loss"
                anchorPercent={pingBucketAnchorPercent(
                  hoveredLossIndex,
                  pingBuckets.length,
                )}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：ping 显示值不变时整区跳过（对象每 tick 换引用）。
  pingDisplayEqual(prev.ping, next.ping) &&
  prev.pingBuckets === next.pingBuckets &&
  pingSeriesDisplayEqual(prev.pingSeries, next.pingSeries) &&
  prev.activePingIndex === next.activePingIndex &&
  prev.redrawKey === next.redrawKey &&
  prev.hasHomepagePingBinding === next.hasHomepagePingBinding &&
  prev.latencyColor === next.latencyColor &&
  prev.lossColor === next.lossColor &&
  prev.hoveredLatencyBucket === next.hoveredLatencyBucket &&
  prev.hoveredLossBucket === next.hoveredLossBucket &&
  prev.hoveredLatencyIndex === next.hoveredLatencyIndex &&
  prev.hoveredLossIndex === next.hoveredLossIndex);

// 可见 footer 行和屏外测量行共用,免得改样式时两边走样。本身不带 title:可见行的
// title 已经挂了完整 tag 列表,chip 不带 title 时 hover 会穿透到那一行,于是 hover
// 任意 chip 都能看到全部 tag(包括 fit 阶段被丢掉的),而不只是这个 chip 的 label。
function FooterTagChip({ tag }: { tag: DisplayTag }) {
  return (
    <span
      data-tag={tag.color}
      className="dstatus-tag-chip"
      style={{ background: "var(--tag-bg)", color: "var(--tag-fg)" }}
    >
      {tag.label}
    </span>
  );
}

// Doraemon 定制：价格区分度——免费绿色胶囊、收费灰色胶囊（如「¥168/一次性」），
// 纯文本无币种图标；实色底无渐变高光，玻璃卡上不反光，浅/深两套配色。
function PriceBadge({ renewalPrice }: { renewalPrice: string }) {
  const isFree = renewalPrice === "免费";
  return (
    <span
      className={isFree ? "dstatus-price-chip is-free" : "dstatus-price-chip"}
      title={`续费价格 ${renewalPrice}`}
    >
      {renewalPrice}
    </span>
  );
}

const NodeCardFooter = memo(function NodeCardFooter({ footerTags }: { footerTags: DisplayTag[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleTagCount, setVisibleTagCount] = useState(footerTags.length);
  const visibleTags = footerTags.slice(0, visibleTagCount);
  // 完整 tag 列表挂在这一行的 tooltip 上;chip 不带自己的 title,hover 会穿透到行上 ——
  // fit 阶段丢掉的 tag 就靠这个保持可见,不用显示"+N"角标。
  const tagTitle = joinTagTitle(footerTags);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;

    // chip 间距是个固定的 CSS token,每次 effect 跑读一次就够,不必每个 resize tick 都读。
    const styles = window.getComputedStyle(measure);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || "0") || 0;

    const updateVisibleTags = () => {
      const availableWidth = row.clientWidth;
      const children = Array.from(measure.children) as HTMLElement[];
      const tagWidths = children.slice(0, footerTags.length).map((child) => child.offsetWidth);

      let usedWidth = 0;
      let nextVisibleCount = 0;

      for (const width of tagWidths) {
        const nextWidth = usedWidth + (usedWidth > 0 ? gap : 0) + width;
        if (nextWidth > availableWidth) break;
        usedWidth = nextWidth;
        nextVisibleCount += 1;
      }

      // 绝不塌成空行:就算第一个 tag 比可用空间还宽,也照样显示,交给 CSS 省略号截断。
      if (nextVisibleCount === 0 && tagWidths.length > 0) nextVisibleCount = 1;

      setVisibleTagCount((current) =>
        current === nextVisibleCount ? current : nextVisibleCount,
      );
    };

    updateVisibleTags();

    let cancelled = false;
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateVisibleTags);
    if (observer) {
      observer.observe(row);
    } else {
      window.addEventListener("resize", updateVisibleTags);
    }
    // 字体替换会在首次绘制后改变 tag 宽度;字体就绪后重新测量一次,
    // 但若卡片在 promise resolve 前已卸载则跳过。
    document.fonts?.ready.then(() => {
      if (!cancelled) updateVisibleTags();
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (!observer) window.removeEventListener("resize", updateVisibleTags);
    };
  }, [footerTags]);

  if (footerTags.length === 0) return null;
  return (
    <div className="server-card-footer">
      <div className="dstatus-tags-row" ref={rowRef} title={tagTitle}>
        {visibleTags.map((tag, index) => (
          <FooterTagChip key={`${tag.label}-${index}`} tag={tag} />
        ))}
      </div>
      <div className="dstatus-tags-row dstatus-tags-measure" ref={measureRef} aria-hidden>
        {footerTags.map((tag, index) => (
          <FooterTagChip key={`${tag.label}-${index}`} tag={tag} />
        ))}
      </div>
    </div>
  );
}, (prev, next) =>
  // v1.0.43 性能：标签内容不变时跳过——否则每 tick 重渲染且
  // useLayoutEffect 重新测量全部 chip 宽度（强制布局）。
  prev.footerTags.length === next.footerTags.length &&
  prev.footerTags.every((tag, i) => tag.label === next.footerTags[i].label && tag.color === next.footerTags[i].color));
