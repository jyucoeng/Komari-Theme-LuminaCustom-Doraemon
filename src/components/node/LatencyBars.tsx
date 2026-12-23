import { useCallback, useMemo, useState } from "react";
import { CanvasStrip, fillRoundedRect, safeCanvasColor } from "./CanvasStrip";
import { getBarGeometry, getBarSlot, PING_BAR_HEIGHT, PING_BAR_HOVER_HEIGHT, PING_BAR_RADIUS, PING_BAR_STRIP_HEIGHT } from "./nodeCardShared";
import { latencyBarColor, saturateColor } from "@/utils/metricTone";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import type { PingOverviewBucket } from "@/types/komari";

interface LatencyBarsProps {
  buckets: PingOverviewBucket[];
  max: number;
  redrawKey?: string;
  height?: number;
  // Doraemon 定制：列表网络列柱子弹性填满列宽（卡片仍封顶 7px 居中）。
  fillWidth?: boolean;
  onHoverIndex?: (index: number | null) => void;
}

// Doraemon 定制（原自定义 Body 第 12 项原生搬入）：柱子用参考站渐变色；
// 平时柱高为满高的 62.5% 居中，hover 的柱子同色相更饱和并长到满高
// （约 1.6 倍），不变白。无数据为浅灰。

export function LatencyBars({ buckets, max, redrawKey, height = PING_BAR_STRIP_HEIGHT, fillWidth = false, onHoverIndex }: LatencyBarsProps) {
  // Doraemon 定制：延迟柱子色标来自主题设置「延迟柱子配色」；
  // 纯超时（有样本全失败）用 timeoutBarColor 深红，无样本保持浅灰。
  const { latencyBarStops, timeoutBarColor } = useThemeSettings();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const bars = useMemo(
    () => {
      // CSS 色变化时需要重新解析预计算的 canvas 色值。
      void redrawKey;
      return buckets.map((bucket) => {
        const has = bucket.value != null;
        // 纯超时：桶内有样本但延迟值为空（全部失败），与无样本区分。
        const timeout = !has && bucket.total > 0;
        return {
          value: bucket.value ?? 0,
          has: has || timeout,
          index: bucket.index,
          tone: safeCanvasColor(
            timeout ? timeoutBarColor : latencyBarColor(bucket.value, latencyBarStops),
          ),
        };
      });
    },
    [buckets, redrawKey, latencyBarStops, timeoutBarColor],
  );

  const getHoverIndex = useCallback(
    (offsetX: number, width: number) => {
      const slot = getBarSlot(offsetX, width, bars.length);
      return slot == null ? null : bars[slot]?.index ?? null;
    },
    [bars],
  );

  const handleHover = useCallback(
    (index: number | null) => {
      setHoveredIndex(index);
      onHoverIndex?.(index);
    },
    [onHoverIndex],
  );

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const inactiveColor = safeCanvasColor("var(--progress-bg)");
      const { gap, barWidth, offset } = getBarGeometry(width, bars.length, fillWidth);
      void max; // 柱高统一（参考站 样式），只靠颜色编码，不再按数值缩放。

      bars.forEach(({ has, tone, index }, position) => {
        const hovered = index === hoveredIndex;
        const barHeight = Math.min(height, hovered ? PING_BAR_HOVER_HEIGHT : PING_BAR_HEIGHT);
        const x = offset + position * (barWidth + gap);
        // 居中对齐：hover 长高时上下一起伸，不顶出图表区。
        const y = (height - barHeight) / 2;

        ctx.globalAlpha = has ? 0.94 : 0.55;
        ctx.fillStyle = has ? (hovered ? saturateColor(tone) : tone) : inactiveColor;
        fillRoundedRect(ctx, x, y, barWidth, barHeight, PING_BAR_RADIUS);
      });

      ctx.globalAlpha = 1;
    },
    [bars, max, hoveredIndex, fillWidth],
  );

  return (
    <CanvasStrip
      className="health-bar-row"
      height={height}
      redrawKey={`${redrawKey ?? ""}:${hoveredIndex ?? ""}`}
      getHoverIndex={getHoverIndex}
      onHoverIndex={handleHover}
      draw={draw}
    />
  );
}
