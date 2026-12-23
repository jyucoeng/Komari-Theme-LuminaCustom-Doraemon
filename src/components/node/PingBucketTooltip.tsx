import type { CSSProperties } from "react";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import type { PingOverviewBucket } from "@/types/komari";
import {
  DEFAULT_TIMEOUT_BAR_COLOR,
  latencyBarColor,
  lossBarColor,
  type LatencyBarStop,
  type LossBarStop,
} from "@/utils/metricTone";
import { formatPingBucketClock, formatPingBucketValue } from "./pingBucketText";

/** tooltip 圆点/数值颜色 = 该柱当前色标颜色（延迟读延迟色标、丢包读丢包色标）；
 *  无数据回落浅灰轨道色。 */
export function pingBucketTooltipColor(
  bucket: PingOverviewBucket,
  kind: "latency" | "loss",
  latencyBarStops?: readonly LatencyBarStop[],
  lossBarStops?: readonly LossBarStop[],
  timeoutBarColor?: string,
) {
  if (kind === "latency") {
    // 纯超时（有样本全失败）圆点/数值与柱子同深红；无样本浅灰。
    if (bucket.value == null && bucket.total > 0) {
      return timeoutBarColor ?? DEFAULT_TIMEOUT_BAR_COLOR;
    }
    return latencyBarColor(bucket.value, latencyBarStops);
  }
  return lossBarColor(
    bucket.total > 0 ? bucket.loss : null,
    lossBarStops,
    timeoutBarColor ?? DEFAULT_TIMEOUT_BAR_COLOR,
  );
}

/**
 * Doraemon 定制（参考站 样式）：两行居中——第一行 HH:MM:SS 时间（深灰），
 * 第二行小圆点 + 数值（延迟「117 ms」/ 丢包「5.6%」），圆点与数值同为
 * 该柱色标颜色；无「延迟/丢包」标签、无样本数。近纯白底、淡灰描边、
 * 圆角 7px、无箭头，柱子正上方居中（anchorPercent 为柱中心百分比，
 * 两端夹紧防溢出），深色主题深底白字（见 node-card.css）。
 */
export function PingBucketTooltip({
  bucket,
  kind,
  className,
  anchorPercent,
  anchorLeft,
  clampAnchor = true,
}: {
  bucket: PingOverviewBucket;
  kind: "latency" | "loss";
  className?: string;
  anchorPercent?: number;
  /** 柱带定宽居中时（紧凑卡）用像素偏移锚点，优先于 anchorPercent。 */
  anchorLeft?: string;
  /** Doraemon 定制：列表视图锚点已按视口夹紧时传 false，不再按柱带宽度二次夹紧。 */
  clampAnchor?: boolean;
}) {
  const { latencyBarStops, lossBarStops, timeoutBarColor } = useThemeSettings();
  const clock = formatPingBucketClock(bucket);
  const color = pingBucketTooltipColor(bucket, kind, latencyBarStops, lossBarStops, timeoutBarColor);
  const anchor = anchorLeft ?? (anchorPercent == null ? undefined : `${anchorPercent}%`);
  // tooltip 最小宽 104px，锚点两端各留 56px，避免边缘柱溢出柱带。
  const left =
    anchor == null
      ? undefined
      : clampAnchor
        ? `clamp(56px, ${anchor}, calc(100% - 56px))`
        : anchor;
  const style: CSSProperties | undefined =
    left == null ? undefined : { left, transform: "translateX(-50%)" };
  return (
    <div className={className ?? "ping-bucket-tooltip"} role="tooltip" style={style}>
      {clock && <div className="ping-bucket-tooltip-time">{clock}</div>}
      <div className="ping-bucket-tooltip-row">
        <span
          className="ping-bucket-tooltip-dot"
          style={{ background: color }}
          aria-hidden
        />
        <span className="ping-bucket-tooltip-value" style={{ color }}>
          {formatPingBucketValue(bucket, kind)}
        </span>
      </div>
    </div>
  );
}

/** 柱中心在柱带中的百分比（tooltip 居中锚点）。 */
export function pingBucketAnchorPercent(index: number, total: number) {
  if (total <= 0) return 50;
  return ((index + 0.5) / total) * 100;
}
