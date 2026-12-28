import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ListFilter } from "@/components/ui/icons";
import { clsx } from "clsx";
import { Flag } from "@/components/ui/Flag";
import { OsLogo } from "@/components/ui/OsLogo";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
import {
  useNodeCardModel,
  type NodePingSeries,
} from "@/hooks/useNodeCardModel";
import { useListColumns } from "@/hooks/useListColumns";
import { useHomeSort } from "@/hooks/useHomeSort";
import { useNodeFilter } from "@/hooks/useNodeFilter";
import { useLayoutTransition } from "@/hooks/useLayoutTransition";
import { useNodeStatusFlash } from "@/hooks/useNodeStatusFlash";
import { useCanvasRedrawKey } from "@/hooks/useMetricColors";
import { formatBillingCycle } from "@/utils/billing";
import {
  formatBytes,
  formatByteRate,
  formatNumber,
  formatRelativeTime,
} from "@/utils/format";
import { getDisplayRegionCode } from "@/utils/geo";
import { getReportedGpuLabel } from "@/utils/gpu";
import { latencyTextColor, lossTextColor, speedRateColor } from "@/utils/metricTone";
import {
  getNodeFieldDefinition,
  resolveIpStackLabel,
  type NodeFieldId,
} from "@/utils/nodeFields";
import { trafficTypeLabel, UNLIMITED_TRAFFIC_LABEL, UNLIMITED_TRAFFIC_SYMBOL } from "@/utils/traffic";
import { UnlimitedText } from "./UnlimitedSymbol";
import { PriceChipIcon } from "./PriceChipIcon";
import { LatencyBars } from "./LatencyBars";
import { QualityBars } from "./QualityBars";
import { PingBucketTooltip, pingBucketAnchorPercent } from "./PingBucketTooltip";
import type { PingOverviewBucket } from "@/types/komari";
import { PingTaskTabs } from "./PingTaskTabs";
import { ConnectionsLine } from "./ConnectionsLine";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { attentionAttrs } from "@/utils/nodeAttention";
import { AttentionReasons } from "./AttentionReasons";
import {
  clamp01,
  compactPercentText,
  formatOsLabel,
  joinTagTitle,
  metricBarPaint,
  nodeDetailLinkLabels,
} from "./nodeCardShared";

type NodeCardModel = ReturnType<typeof useNodeCardModel>;

function formatShortDate(raw: string | number | null | undefined): string {
  if (raw == null) return "—";
  const str = String(raw).trim();
  if (!str) return "—";
  const ts = Date.parse(str);
  if (Number.isNaN(ts) || ts <= 0) return "—";
  return new Date(ts).toISOString().slice(0, 10);
}

function worstSeriesLoss(series: NodePingSeries[]): number | null {
  let worst: number | null = null;
  for (const item of series) {
    const loss = item.ping.loss;
    if (loss == null || !Number.isFinite(loss)) continue;
    if (worst == null || loss > worst) worst = loss;
  }
  return worst;
}

// 列表网络列的延迟/丢包柱数上限:配窄列宽,柱子仍清晰可读；
// 实际桶数跟随设置取 min(设置, 12)。
const LIST_PING_BUCKETS = 12;
// Same height as the CPU gauge track, so the history bars do not add a row.
const LIST_PING_BAR_HEIGHT = 8;

type ListGaugeStyle = CSSProperties & {
  "--list-gauge-color": string;
  "--list-gauge-fill": string;
};

type DynamicListStyle = CSSProperties & {
  "--node-list-grid-template"?: string;
  "--node-list-min-width"?: string;
};

function pctText(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return compactPercentText(value);
}

// 细 CSS 分段条 + 百分比,与大卡 MetricBar 同一视觉语言,但压成一格(数值在上、细条在下)。
const ListGauge = memo(function ListGauge({
  value,
  fraction,
  paint,
  unit = "%",
  note,
  noteTitle,
}: {
  value: string;
  fraction: number;
  paint: string;
  unit?: string;
  /** Doraemon 定制：数值旁弱化小字（如流量口径英文原始值「max」），空则不显示。 */
  note?: string;
  /** Doraemon 定制：note 的中文全称（如「取最大」），供 title/aria 使用。 */
  noteTitle?: string;
}) {
  // Doraemon 定制：变红阈值读主题设置（默认 90%），四视图统一。
  const { metricBarRedThresholdPct } = useThemeSettings();
  const style: ListGaugeStyle = {
    "--list-gauge-color": metricBarPaint(paint, fraction, metricBarRedThresholdPct),
    "--list-gauge-fill": `${(Math.round(clamp01(fraction) * 18) / 18) * 100}%`, // v1.0.45：18 段量化（与大卡一致）
  };
  return (
    <div className="node-list-gauge" title={note ? noteTitle : undefined} aria-label={note && noteTitle ? `流量口径 ${noteTitle}` : undefined}>
      <span className="node-list-gauge-value tabular">
        <AnimatedValue text={value} />
        {unit && <small>{unit}</small>}
        {/* Doraemon 定制：口径小标签跟在百分比后弱化显示。 */}
        {note && (
          <span className="metric-label-note" title={noteTitle}>
            · {note}
          </span>
        )}
      </span>
      <span className="node-list-gauge-track" style={style} aria-hidden />
    </div>
  );
}, (prev, next) =>
  // v1.0.45 性能：按显示值比较；填充 18 段量化。
  prev.value === next.value &&
  prev.paint === next.paint &&
  prev.unit === next.unit &&
  prev.note === next.note &&
  prev.noteTitle === next.noteTitle &&
  Math.round(clamp01(prev.fraction) * 18) === Math.round(clamp01(next.fraction) * 18) &&
  (prev.fraction >= 0.9) === (next.fraction >= 0.9));

// 一格两行的小堆叠(实时速率/在线到期共用):每行「值 + 可选单位」,可单独着色。
const StackLine = memo(function StackLine({
  icon,
  value,
  unit,
  color,
}: {
  icon?: React.ReactNode;
  value: string;
  unit?: string;
  color?: string;
}) {
  return (
    <span className="node-list-line" style={color ? { color } : undefined}>
      {icon && <span className="node-list-line-icon">{icon}</span>}
      <span className="node-list-line-value tabular">
        <AnimatedValue text={value} />
        {unit && <small>{unit}</small>}
      </span>
    </span>
  );
}, (prev, next) =>
  // v1.0.45 性能：按显示值比较，icon 每 tick 新建不参与。
  prev.value === next.value && prev.unit === next.unit && prev.color === next.color);

/**
 * Doraemon 定制：列表网络列延迟/丢包一行（标签+柱+当前值），hover 柱子出与
 * 卡片视图同一个两行 tooltip（时间+数值，点/数字同柱色）。
 * 列表容器 overflow hidden + 横向滚动，tooltip 若留在行内会被首行顶部与
 * 容器边缘裁切，所以 portal 到 body 用 fixed 定位：锚点按柱中心算并夹紧
 * 到视口内（两端各留 60px），柱带离视口顶部太近时翻到柱子下方。
 * 滚动/缩放时重新量柱带位置，tooltip 跟着走不脱锚。
 */
function ListPingRow({
  label,
  kind,
  buckets,
  max,
  redrawKey,
  value,
}: {
  label: string;
  kind: "latency" | "loss";
  buckets: PingOverviewBucket[];
  max?: number;
  redrawKey: string;
  value: ReactNode;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [anchorRect, setAnchorRect] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const barsRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    const rect = barsRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchorRect({ left: rect.left, top: rect.top, width: rect.width });
  }, []);

  const handleHover = useCallback(
    (index: number | null) => {
      setHoveredIndex(index);
      if (index != null) measure();
    },
    [measure],
  );

  // hover 期间页面/列表滚动或窗口缩放，柱带位置变了要重新量。
  useEffect(() => {
    if (hoveredIndex == null) return;
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [hoveredIndex, measure]);

  const hoveredBucket =
    hoveredIndex == null ? null : buckets[hoveredIndex] ?? null;
  // 锚点先按柱带内夹紧（两端留 56px 同卡片），再夹紧到视口内防边缘裁切。
  let tooltipAnchorLeft: string | undefined;
  let tooltipBelow = false;
  if (hoveredBucket && hoveredIndex != null && anchorRect) {
    const centerInStrip =
      (pingBucketAnchorPercent(hoveredIndex, buckets.length) / 100) *
      anchorRect.width;
    const clampedInStrip = Math.min(
      Math.max(centerInStrip, 56),
      Math.max(56, anchorRect.width - 56),
    );
    const centerInViewport = Math.min(
      Math.max(anchorRect.left + clampedInStrip, 60),
      Math.max(60, window.innerWidth - 60),
    );
    tooltipAnchorLeft = `${centerInViewport - anchorRect.left}px`;
    // tooltip 两行约 48px 高 + 5px 间距，顶部放不下就翻到柱子下方。
    tooltipBelow = anchorRect.top < 64;
  }

  return (
    <div className="node-list-ping-row">
      <span className="node-list-ping-label">{label}</span>
      <div className="node-list-ping-bars" ref={barsRef}>
        {kind === "latency" ? (
          <LatencyBars
            buckets={buckets}
            max={max ?? 0}
            redrawKey={redrawKey}
            height={LIST_PING_BAR_HEIGHT}
            fillWidth
            onHoverIndex={handleHover}
          />
        ) : (
          <QualityBars
            buckets={buckets}
            redrawKey={redrawKey}
            height={LIST_PING_BAR_HEIGHT}
            fillWidth
            onHoverIndex={handleHover}
          />
        )}
      </div>
      {value}
      {hoveredBucket &&
        anchorRect &&
        createPortal(
          <div
            className={`node-list-ping-tooltip-anchor${tooltipBelow ? " is-below" : ""}`}
            style={{
              left: anchorRect.left,
              top: anchorRect.top,
              width: anchorRect.width,
            }}
          >
            <PingBucketTooltip
              bucket={hoveredBucket}
              kind={kind}
              anchorLeft={tooltipAnchorLeft}
              clampAnchor={false}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

// Network column: ping tasks sit on one line, with the active task's history
// bars underneath at gauge height. One row per task was doubling list row height.
function ListLatency({
  pingSeries,
  activeIndex,
  onSelect,
  redrawKey,
}: {
  pingSeries: NodePingSeries[];
  activeIndex: number;
  onSelect: (index: number) => void;
  redrawKey: string;
}) {
  const { ping, buckets, latencyColor, lossColor } = pingSeries[activeIndex];
  const latency = ping.lastValue;
  return (
    <div className="node-list-latency">
      <PingTaskTabs
        view="list"
        series={pingSeries}
        activeIndex={activeIndex}
        onSelect={onSelect}
        size="small"
        dense
      />
      {/* Doraemon 定制：列表网络列延迟/丢包各一行小块（标签+柱+当前值），
          与大卡/mini 的延迟、丢包两块对应；柱子与右侧数值都跟随当前选中的
          三网任务。两行结构必须完全同构（标签定宽、柱子等宽、数值等宽占位），
          否则柱子 canvas 宽度不同、封顶柱宽居中偏移，两行条看着不等长。 */}
      <ListPingRow
        label="延迟"
        kind="latency"
        buckets={buckets}
        max={ping.max}
        redrawKey={redrawKey}
        value={
          <span
            className="node-list-ping-value node-list-ping-latency tabular"
            style={{ color: latencyColor }}
          >
            <AnimatedValue text={latency != null ? formatNumber(latency) : "—"} />
            {latency != null && <small>ms</small>}
          </span>
        }
      />
      <ListPingRow
        label="丢包"
        kind="loss"
        buckets={buckets}
        redrawKey={redrawKey}
        value={
          <span
            className="node-list-ping-value node-list-ping-loss tabular"
            style={{ color: lossColor }}
          >
            <AnimatedValue text={ping.loss != null ? formatNumber(ping.loss) : "—"} />
            {ping.loss != null && <small>%</small>}
          </span>
        }
      />
    </div>
  );
}

function renderDynamicCell(
  colId: NodeFieldId,
  model: NodeCardModel,
  pingIndex: number,
  setActivePingIndex: (index: number) => void,
  redrawKey: string,
  showConnections: boolean,
) {
  if (!model.node) return null;
  const {
    node,
    traffic,
    pingSeries,
    hasHomepagePingBinding,
    footerTags,
    expire,
    expireColor,
    uptime,
    renewalPrice,
    loadFraction,
    upRate,
    downRate,
    osName,
    attention,
  } = model;

  const def = getNodeFieldDefinition(colId);
  const alignClass =
    def.align === "center"
      ? "is-align-center"
      : def.align === "right"
        ? "is-align-right"
        : "is-align-left";
  const usedPct = traffic.unlimited ? UNLIMITED_TRAFFIC_SYMBOL : `${formatNumber((clamp01(traffic.fraction) * 100))}%`;
  const primaryPing = pingSeries[0]?.ping;
  const primaryLoss = worstSeriesLoss(pingSeries);

  switch (colId) {
    case "node":
      return (
        <div key={colId} className="node-list-cell node-list-node">
          <AttentionReasons attention={attention} />
          <div className="node-list-node-text">
            <div className="node-list-node-head">
              {/* Doraemon 定制：节点名前状态小圆点，在线绿、离线红、未知灰。 */}
              <span
                className={`node-list-status-dot${
                  node.online === true
                    ? " is-online"
                    : node.online === false
                      ? " is-offline"
                      : ""
                }`}
                aria-label={
                  node.online === true ? "在线" : node.online === false ? "离线" : "未知"
                }
              />
              <Flag region={node.region} size={14} />
              <span className="node-list-name" title={node.name}>
                {node.name}
              </span>
            </div>
            {/* Doraemon 定制：列表已有独立价格列，节点名下不再重复价格胶囊，
                只留标签（卡片视图的价格胶囊不受影响）。 */}
            {footerTags.length > 0 && (
              <div
                className="node-list-chips"
                title={joinTagTitle(footerTags)}
              >
                {footerTags.map((tag, index) => (
                  <span
                    key={`${tag.label}-${index}`}
                    className="dstatus-tag-chip"
                    data-tag={tag.color}
                    style={{ background: "var(--tag-bg)", color: "var(--tag-fg)" }}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      );

    case "os": {
      const rawOs = node.os?.trim() ?? "";
      return (
        <div key={colId} className="node-list-cell col-os">
          {rawOs ? (
            <>
              <OsLogo value={node.os} size={14} />
              <span className="node-list-os-name" title={rawOs}>
                {formatOsLabel(osName, node.os)}
              </span>
            </>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "cpu":
      return (
        <div key={colId} className="node-list-cell col-metric">
          <ListGauge
            value={pctText(node.cpuPct)}
            fraction={node.cpuPct / 100}
            paint="var(--progress-cpu)"
          />
        </div>
      );

    case "memory":
      return (
        <div key={colId} className="node-list-cell col-metric">
          <ListGauge
            value={pctText(node.ramPct)}
            fraction={node.ramPct / 100}
            paint="var(--progress-memory)"
          />
        </div>
      );

    case "disk":
      return (
        <div key={colId} className="node-list-cell col-metric">
          <ListGauge
            value={pctText(node.diskPct)}
            fraction={node.diskPct / 100}
            paint="var(--progress-disk)"
          />
        </div>
      );

    case "load":
      return (
        <div key={colId} className="node-list-cell col-load">
          <ListGauge
            value={formatNumber(node.load1)}
            unit=""
            fraction={loadFraction}
            paint="var(--progress-load)"
          />
        </div>
      );

    case "live_speed":
      return (
        <div key={colId} className="node-list-cell col-live node-list-stack">
          <StackLine
            icon={<ArrowUp size={11} strokeWidth={2.4} />}
            value={upRate.value}
            unit={upRate.unit}
            color={speedRateColor(upRate.unit)}
          />
          <StackLine
            icon={<ArrowDown size={11} strokeWidth={2.4} />}
            value={downRate.value}
            unit={downRate.unit}
            color={speedRateColor(downRate.unit)}
          />
        </div>
      );

    case "traffic":
      return (
        <div
          key={colId}
          className="node-list-cell col-traffic"
          title={`剩余 ${traffic.remainingLabel} · ${traffic.detail}${traffic.typeShortLabel ? ` · ${traffic.typeLabel}` : ""}`}
        >
          <div className="node-list-traffic-rows">
            <StackLine
              icon={<ArrowUp size={11} strokeWidth={2.1} />}
              value={formatBytes(node.trafficUp)}
            />
            <StackLine
              icon={<ArrowDown size={11} strokeWidth={2.1} />}
              value={formatBytes(node.trafficDown)}
            />
          </div>
          <span className="node-list-traffic-quota-wrap">
            <span className="node-list-traffic-quota" style={{ color: traffic.color }}>
              <UnlimitedText text={usedPct} />
            </span>
            {/* Doraemon 定制：列表流量列口径标签显示后台英文原始值（sum/max/min/up/down），
                叠在配额百分比下方弱化显示，title 带中文全称，无口径数据不显示。 */}
            {traffic.typeShortLabel && (
              <span className="metric-label-note" title={traffic.typeLabel}>
                {traffic.typeShortLabel}
              </span>
            )}
          </span>
        </div>
      );

    case "network":
      // Doraemon 定制：列表 TCP/UDP 连接行与大卡统一，同一开关控制，
      // 放在网络列延迟区上方；无 Ping 绑定时只显示连接行，不丢数据。
      return (
        <div key={colId} className="node-list-cell col-net">
          {showConnections || hasHomepagePingBinding ? (
            <div className="node-list-latency">
              {showConnections && (
                <ConnectionsLine tcp={node.connectionsTcp} udp={node.connectionsUdp} />
              )}
              {hasHomepagePingBinding && (
                <ListLatency
                  pingSeries={pingSeries}
                  activeIndex={pingIndex}
                  onSelect={setActivePingIndex}
                  redrawKey={redrawKey}
                />
              )}
            </div>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "life":
      return (
        <div key={colId} className="node-list-cell col-life node-list-stack" title={expire.title}>
          <StackLine value={uptime.value} unit={uptime.unit} color="var(--progress-cpu)" />
          <StackLine value={expire.value} unit={expire.unit} color={expireColor} />
        </div>
      );

    // ── 基础与身份字段 ──────────────────────────────────────────────────────
    case "online":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          <span
            className={clsx(
              "node-list-status-pill",
              node.online === true
                ? "is-online"
                : node.online === false
                  ? "is-offline"
                  : "is-unknown",
            )}
          >
            <span className="node-list-status-dot" />
            {node.online === true ? "在线" : node.online === false ? "离线" : "未知"}
          </span>
        </div>
      );

    case "name":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)} title={node.name}>
          <span className="node-list-name">{node.name}</span>
        </div>
      );

    case "group":
      // Doraemon 定制：分组值用与卡片分组一致的灰色胶囊，无分组显示 —。
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.group?.trim() ? (
            <span className="node-list-group-badge" title={node.group.trim()}>
              {node.group.trim()}
            </span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "region": {
      const code = getDisplayRegionCode(node.region);
      return (
        <div key={colId} className={clsx("node-list-cell node-list-inline", alignClass)}>
          <Flag region={node.region} size={14} />
          <span className="tabular">{code || "—"}</span>
        </div>
      );
    }

    case "tags":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell", alignClass)}
          title={footerTags.length > 0 ? joinTagTitle(footerTags) : undefined}
        >
          {footerTags.length > 0 ? (
            <div className="node-list-chips">
              {footerTags.map((tag, idx) => (
                <span
                  key={`${tag.label}-${idx}`}
                  className="dstatus-tag-chip"
                  data-tag={tag.color}
                  style={{ background: "var(--tag-bg)", color: "var(--tag-fg)" }}
                >
                  {tag.label}
                </span>
              ))}
            </div>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "public_remark":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell", alignClass)}
          title={node.public_remark || undefined}
        >
          {node.public_remark?.trim() ? (
            <span className="node-list-ellipsis">{node.public_remark.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "ipv4":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell tabular", alignClass)}
          title={node.ipv4 || undefined}
        >
          {node.ipv4?.trim() ? (
            <span className="node-list-ellipsis">{node.ipv4.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "ipv6":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell tabular", alignClass)}
          title={node.ipv6 || undefined}
        >
          {node.ipv6?.trim() ? (
            <span className="node-list-ellipsis">{node.ipv6.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "ip_stack": {
      // Doraemon 定制：IPv4 被墙时列表 IP 栈列同步变红标注，与卡片胶囊一致。
      const label = model.ipv4Blocked
        ? node.ipv6?.trim()
          ? "IPv4 被墙 / IPv6"
          : "IPv4 被墙"
        : resolveIpStackLabel(node.ipv4, node.ipv6);
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {label ? (
            <span
              className={clsx(
                "node-list-badge",
                model.ipv4Blocked && "is-ipv4-blocked",
              )}
              title={
                model.ipv4Blocked
                  ? "IPv4 三网 100% 丢包，IPv6 正常"
                  : undefined
              }
            >
              {label}
            </span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "weight":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.weight}
        </div>
      );

    case "hidden":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.hidden ? (
            <span className="node-list-badge is-warn">隐藏</span>
          ) : (
            <span className="node-list-muted">公开</span>
          )}
        </div>
      );

    case "uuid":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell tabular", alignClass)}
          title={node.uuid}
        >
          <span className="node-list-ellipsis">{node.uuid}</span>
        </div>
      );

    // ── 硬件与系统规格字段 ──────────────────────────────────────────────────
    case "cpu_name":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell", alignClass)}
          title={node.cpu_name || undefined}
        >
          {node.cpu_name?.trim() ? (
            <span className="node-list-ellipsis">{node.cpu_name.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "cpu_cores":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.cpu_cores > 0 ? `${node.cpu_cores} 核` : "—"}
        </div>
      );

    case "arch":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.arch?.trim() ? (
            <span className="node-list-badge">{node.arch.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "virtualization":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.virtualization?.trim() ? (
            <span className="node-list-badge">{node.virtualization.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "kernel_version":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell tabular", alignClass)}
          title={node.kernel_version || undefined}
        >
          {node.kernel_version?.trim() ? (
            <span className="node-list-ellipsis">{node.kernel_version.trim()}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "gpu_name": {
      const gpuLabel = getReportedGpuLabel(node.gpu) || node.gpu_name?.trim() || "";
      return (
        <div
          key={colId}
          className={clsx("node-list-cell", alignClass)}
          title={gpuLabel || undefined}
        >
          {gpuLabel ? (
            <span className="node-list-ellipsis">{gpuLabel}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "mem_total":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.mem_total > 0 ? formatBytes(node.mem_total) : "—"}
        </div>
      );

    case "swap_total":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.swap_total > 0 ? formatBytes(node.swap_total) : "—"}
        </div>
      );

    case "disk_total":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.disk_total > 0 ? formatBytes(node.disk_total) : "—"}
        </div>
      );

    // ── 实时资源与进程指标 ──────────────────────────────────────────────────
    case "ram_used":
      return (
        <div key={colId} className="node-list-cell node-list-stack">
          {(node.ramTotal || node.mem_total) > 0 ? (
            <>
              <StackLine value={formatBytes(node.ramUsed)} color="var(--progress-memory)" />
              <StackLine value={`/ ${formatBytes(node.ramTotal || node.mem_total)}`} />
            </>
          ) : (
            <span className="node-list-muted">--</span>
          )}
        </div>
      );

    case "swap": {
      const swapTotal = node.swapTotal || node.swap_total || 0;
      const swapPct = swapTotal > 0 ? (node.swapUsed / swapTotal) * 100 : 0;
      return (
        <div key={colId} className="node-list-cell col-metric">
          {swapTotal > 0 ? (
            <ListGauge
              value={pctText(swapPct)}
              fraction={swapPct / 100}
              paint="var(--progress-swap)"
            />
          ) : (
            <span className="node-list-muted">未启用</span>
          )}
        </div>
      );
    }

    case "swap_used": {
      const swapTotal = node.swapTotal || node.swap_total || 0;
      return (
        <div key={colId} className="node-list-cell node-list-stack">
          {swapTotal > 0 ? (
            <>
              <StackLine value={formatBytes(node.swapUsed)} color="var(--progress-swap)" />
              <StackLine value={`/ ${formatBytes(swapTotal)}`} />
            </>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "disk_used":
      return (
        <div key={colId} className="node-list-cell node-list-stack">
          {(node.diskTotal || node.disk_total) > 0 ? (
            <>
              <StackLine value={formatBytes(node.diskUsed)} color="var(--progress-disk)" />
              <StackLine value={`/ ${formatBytes(node.diskTotal || node.disk_total)}`} />
            </>
          ) : (
            <span className="node-list-muted">--</span>
          )}
        </div>
      );

    case "load5":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <AnimatedValue text={formatNumber(node.load5)} />
        </div>
      );

    case "load15":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <AnimatedValue text={formatNumber(node.load15)} />
        </div>
      );

    case "load_all":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <span>
            {formatNumber(node.load1)} / {formatNumber(node.load5)} / {formatNumber(node.load15)}
          </span>
        </div>
      );

    case "process":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <AnimatedValue text={String(node.process)} />
        </div>
      );

    case "connections":
      return (
        <div key={colId} className="node-list-cell node-list-stack">
          <StackLine value={`TCP ${node.connectionsTcp}`} />
          <StackLine value={`UDP ${node.connectionsUdp}`} />
        </div>
      );

    case "connections_tcp":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <AnimatedValue text={String(node.connectionsTcp)} />
        </div>
      );

    case "connections_udp":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <AnimatedValue text={String(node.connectionsUdp)} />
        </div>
      );

    case "gpu_pct": {
      const hasGpu = Boolean(
        getReportedGpuLabel(node.gpu) || node.gpu_name?.trim() || node.gpuPct > 0,
      );
      return (
        <div key={colId} className="node-list-cell col-metric">
          {hasGpu ? (
            <ListGauge
              value={pctText(node.gpuPct)}
              fraction={node.gpuPct / 100}
              paint="var(--progress-cpu)"
            />
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "gpu_mem":
      return (
        <div key={colId} className="node-list-cell node-list-stack">
          {node.gpuMemTotal > 0 ? (
            <>
              <StackLine value={formatBytes(node.gpuMemUsed)} />
              <StackLine value={`/ ${formatBytes(node.gpuMemTotal)}`} />
            </>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "gpu_temp":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.gpuTemp > 0 ? `${formatNumber(node.gpuTemp)}°C` : "—"}
        </div>
      );

    // ── 网络、流量与延迟细分字段 ────────────────────────────────────────────
    case "net_up":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          <StackLine
            icon={<ArrowUp size={11} strokeWidth={2.4} />}
            value={upRate.value}
            unit={upRate.unit}
            color={speedRateColor(upRate.unit)}
          />
        </div>
      );

    case "net_down":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          <StackLine
            icon={<ArrowDown size={11} strokeWidth={2.4} />}
            value={downRate.value}
            unit={downRate.unit}
            color={speedRateColor(downRate.unit)}
          />
        </div>
      );

    case "speed": {
      const totalRate = formatByteRate((node.netUp || 0) + (node.netDown || 0));
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          <StackLine
            value={totalRate.value}
            unit={totalRate.unit}
            color={speedRateColor(totalRate.unit)}
          />
        </div>
      );
    }

    case "traffic_up":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <StackLine
            icon={<ArrowUp size={11} strokeWidth={2.1} />}
            value={formatBytes(node.trafficUp)}
          />
        </div>
      );

    case "traffic_down":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          <StackLine
            icon={<ArrowDown size={11} strokeWidth={2.1} />}
            value={formatBytes(node.trafficDown)}
          />
        </div>
      );

    case "traffic_total":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {formatBytes((node.trafficUp || 0) + (node.trafficDown || 0))}
        </div>
      );

    case "traffic_limit":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.traffic_limit > 0 ? formatBytes(node.traffic_limit) : <span className="unlimited-symbol" title={UNLIMITED_TRAFFIC_LABEL}>{UNLIMITED_TRAFFIC_SYMBOL}</span>}
        </div>
      );

    case "traffic_used_pct":
      return (
        <div key={colId} className="node-list-cell col-metric">
          {node.traffic_limit > 0 ? (
            <ListGauge
              value={formatNumber((clamp01(traffic.fraction) * 100))}
              fraction={traffic.fraction}
              paint={traffic.color}
              note={traffic.typeShortLabel || undefined}
              noteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}
            />
          ) : (
            <span className="node-list-muted unlimited-symbol" title={UNLIMITED_TRAFFIC_LABEL}>{UNLIMITED_TRAFFIC_SYMBOL}</span>
          )}
        </div>
      );

    case "traffic_limit_type":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.traffic_limit > 0 ? (
            <span className="node-list-badge">{trafficTypeLabel(node.traffic_limit_type)}</span>
          ) : (
            <span className="node-list-muted">未设限</span>
          )}
        </div>
      );

    case "ping_latency": {
      const lat = primaryPing?.lastValue ?? null;
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {lat != null ? (
            <span style={{ color: latencyTextColor(lat) }}>{formatNumber(lat)} ms</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "ping_avg": {
      const avg = primaryPing?.avg ?? null;
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {avg != null ? (
            <span style={{ color: latencyTextColor(avg) }}>{formatNumber(avg)} ms</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "ping_loss": {
      const loss = primaryLoss;
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {loss != null ? (
            <span style={{ color: lossTextColor(loss) }}>{formatNumber(loss)}%</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    // ── 计费与生命周期字段 ──────────────────────────────────────────────────
    case "uptime":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          <StackLine value={uptime.value} unit={uptime.unit} color="var(--progress-cpu)" />
        </div>
      );

    case "expired_at":
      return (
        <div
          key={colId}
          className={clsx("node-list-cell", alignClass)}
          title={expire.title}
        >
          <StackLine value={expire.value} unit={expire.unit} color={expireColor} />
        </div>
      );

    case "price":
      // Doraemon 定制：价格列胶囊与卡片一致——免费绿胶囊、付费灰胶囊，
      // 同高 22px、币种圆圈图标同卡片；无价格显示 —。
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {renewalPrice ? (
            <span
              className={
                renewalPrice === "免费"
                  ? "dstatus-price-chip is-free"
                  : "dstatus-price-chip"
              }
            >
              <PriceChipIcon price={renewalPrice} />
              {renewalPrice}
            </span>
          ) : node.price === -1 ? (
            <span className="dstatus-price-chip is-free">
              <PriceChipIcon price="免费" />
              免费
            </span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );

    case "billing_cycle": {
      const cycle = formatBillingCycle(node.billing_cycle);
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {cycle ? (
            <span className="node-list-badge">{cycle}</span>
          ) : (
            <span className="node-list-muted">—</span>
          )}
        </div>
      );
    }

    case "currency":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {node.currency?.trim() || "—"}
        </div>
      );

    case "auto_renewal":
      return (
        <div key={colId} className={clsx("node-list-cell", alignClass)}>
          {node.auto_renewal ? (
            <span className="node-list-badge is-ok">是</span>
          ) : (
            <span className="node-list-muted">否</span>
          )}
        </div>
      );

    case "created_at":
      return (
        <div key={colId} className={clsx("node-list-cell tabular", alignClass)}>
          {formatShortDate(node.created_at)}
        </div>
      );

    case "updated_at": {
      const reportedAt = node.updatedAt > 0 ? formatRelativeTime(node.updatedAt) : "";
      const editedAt = formatShortDate(node.updated_at);
      return (
        <div
          key={colId}
          className={clsx("node-list-cell tabular", alignClass)}
          title={editedAt !== "—" ? `资料更新于 ${editedAt}` : undefined}
        >
          {reportedAt || editedAt}
        </div>
      );
    }
  }
}

const NodeRow = memo(function NodeRow({
  uuid,
  columns,
}: {
  uuid: string;
  columns: readonly NodeFieldId[];
}) {
  const redrawKey = useCanvasRedrawKey();
  const themeSettings = useThemeSettings();
  const showConnections = themeSettings.isReady && themeSettings.showConnections;
  const model = useNodeCardModel(uuid, Math.min(themeSettings.pingBarBucketCount, LIST_PING_BUCKETS));
  // 多任务时选中的任务序号。任务数变化(改绑定)后可能越界,取用处再夹一次。
  const [activePingIndex, setActivePingIndex] = useState(0);
  // 必须在骨架分支之前调用(hook 数量恒定):骨架期传 null 状态,不产生闪烁。
  const statusFlash = useNodeStatusFlash(
    model.node ? model.node.online : null,
    model.attention,
  );

  if (!model.node) {
    return (
      <div className="node-list-row skeleton-list-row" aria-busy>
        <span className="skeleton-block" style={{ width: 14, height: 14, borderRadius: 3 }} />
        <div className="skeleton-list-name">
          <span className="skeleton-block" style={{ width: "60%", height: 13 }} />
        </div>
        <div className="skeleton-list-metrics">
          {Array.from({ length: 3 }, (_, i) => (
            <span key={i} className="skeleton-block" style={{ width: 48, height: 11 }} />
          ))}
        </div>
      </div>
    );
  }

  const {
    node,
    traffic,
    pingSeries,
    hasHomepagePingBinding,
    expire,
    uptime,
    upRate,
    downRate,
    isOffline,
    osName,
    attention,
  } = model;
  const pingIndex = Math.min(activePingIndex, pingSeries.length - 1);
  const ping = pingSeries[pingIndex].ping;
  const detailLabels = nodeDetailLinkLabels(node.name, osName, {
    offline: isOffline,
    lastSeen: model.lastSeen,
  });
  // 未命中关注时保留原本的「查看详情」提示 —— 只有真的需要关注才占用 title。
  const attentionProps = attentionAttrs(attention);
  const usedPct = traffic.unlimited ? UNLIMITED_TRAFFIC_SYMBOL : `${formatNumber((clamp01(traffic.fraction) * 100))}%`;
  const statusLabel =
    node.online === true
      ? "在线"
      : node.online === false
        ? model.lastSeen
          ? `离线，最后在线 ${model.lastSeen}`
          : "离线"
        : "状态未知";
  const rowLabel = [
    node.name,
    `系统 ${formatOsLabel(osName, node.os)}`,
    `CPU ${pctText(node.cpuPct)}`,
    `内存 ${pctText(node.ramPct)}`,
    `磁盘 ${pctText(node.diskPct)}`,
    `负载 ${formatNumber(node.load1)}`,
    `上行 ${upRate.value}${upRate.unit}`,
    `下行 ${downRate.value}${downRate.unit}`,
    `流量使用 ${traffic.unlimited ? UNLIMITED_TRAFFIC_LABEL : usedPct}`,
    ...(hasHomepagePingBinding
      ? [`网络延迟 ${ping.lastValue == null ? "无样本" : `${formatNumber(ping.lastValue)} 毫秒`}`]
      : []),
    statusLabel,
    `运行 ${uptime.value}${uptime.unit}`,
    `到期 ${expire.value}${expire.unit}`,
    "查看详情",
  ].join("，");

  return (
    <Link
      to={`/instance/${encodeURIComponent(uuid)}`}
      data-flip-id={uuid}
      // content-enter:骨架行换成真实行时 Link 首次挂载,淡入一次;实时刷新不重建。
      className={clsx(
        "node-list-row content-enter",
        isOffline && "is-offline",
        statusFlash.className,
      )}
      onAnimationEnd={statusFlash.onAnimationEnd}
      {...attentionProps}
      title={attentionProps.title ?? detailLabels.title}
      aria-label={rowLabel}
    >
      {columns.map((colId) =>
        renderDynamicCell(colId, model, pingIndex, setActivePingIndex, redrawKey, showConnections),
      )}
    </Link>
  );
});

export function NodeListView({
  uuids,
  contentRevision,
}: {
  uuids: string[];
  contentRevision: unknown;
}) {
  // 列表档复用同一个 FLIP hook:行高一致、变换同为 translate,表头没有
  // data-flip-id 不参与追踪。
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutTransition(listRef, uuids, undefined, contentRevision);

  const { columns } = useListColumns();
  const sort = useHomeSort();
  const { filter, requestFilterForField } = useNodeFilter();

  // Doraemon 定制：列弹性——模板只按当前可见列生成 minmax(最小宽, fr)，
  // 隐藏某列后其余列按 fr 自动伸展填满，显示回来自动收分，不留空白。
  const listStyle = useMemo<DynamicListStyle>(() => {
    const defs = columns.map(getNodeFieldDefinition);
    const template = defs.map((d) => `minmax(${d.minWidth}px, ${d.fr}fr)`).join(" ");
    const totalMin =
      defs.reduce((sum, d) => sum + d.minWidth, 0) +
      Math.max(0, defs.length - 1) * 14 +
      36;
    return {
      "--node-list-grid-template": template,
      "--node-list-min-width": `${Math.max(640, totalMin)}px`,
    };
  }, [columns]);

  const filteredFieldSet = useMemo(
    () => new Set(filter.rules.map((r) => r.field)),
    [filter.rules],
  );

  return (
    <div className="node-list-scroll">
      <div className="node-list" ref={listRef} style={listStyle}>
        <div className="node-list-row node-list-head" role="row">
          {columns.map((colId) => {
            const def = getNodeFieldDefinition(colId);
            const isSorted = sort.field === colId;
            const hasRule = filteredFieldSet.has(colId);
            const alignClass =
              def.align === "center"
                ? "is-align-center"
                : def.align === "right"
                  ? "is-align-right"
                  : "is-align-left";
            return (
              <div
                key={colId}
                role="columnheader"
                aria-sort={
                  isSorted
                    ? sort.direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
                className={clsx(
                  "node-list-cell node-list-head-cell",
                  alignClass,
                  isSorted && "is-sorted",
                )}
              >
                <button
                  type="button"
                  className="node-list-head-sort-btn"
                  onClick={() => sort.cycleField(colId)}
                  title={`点击按「${def.label}」排序（${def.description}）`}
                >
                  <span className="node-list-head-label">{def.shortLabel}</span>
                  <span className="node-list-head-sort-indicator" aria-hidden>
                    {isSorted ? (sort.direction === "asc" ? "↑" : "↓") : "↕"}
                  </span>
                </button>
                <button
                  type="button"
                  className={clsx("node-list-head-filter-btn", hasRule && "is-active")}
                  onClick={(e) => {
                    e.stopPropagation();
                    requestFilterForField(colId);
                  }}
                  title={`按「${def.label}」添加筛选条件`}
                  aria-label={`按${def.label}筛选`}
                >
                  <ListFilter size={11} />
                </button>
              </div>
            );
          })}
        </div>
        {uuids.map((uuid) => (
          <NodeRow key={uuid} uuid={uuid} columns={columns} />
        ))}
      </div>
    </div>
  );
}
