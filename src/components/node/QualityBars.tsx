import { useCallback, useMemo, useState } from "react";
import { CanvasStrip, fillRoundedRect, safeCanvasColor } from "./CanvasStrip";
import { getBarGeometry, getBarSlot, PING_BAR_HEIGHT, PING_BAR_HOVER_HEIGHT, PING_BAR_RADIUS, PING_BAR_STRIP_HEIGHT } from "./nodeCardShared";
import { lossBarColor, saturateColor } from "@/utils/metricTone";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import type { PingOverviewBucket } from "@/types/komari";

interface QualityBarsProps {
  buckets: PingOverviewBucket[];
  redrawKey?: string;
  // Doraemon 定制：列表网络列用与延迟柱同高的 8px 窄条，默认仍是卡片满高。
  height?: number;
  // Doraemon 定制：列表网络列柱子弹性填满列宽（卡片仍封顶 7px 居中）。
  fillWidth?: boolean;
  onHoverIndex?: (index: number | null) => void;
}

// Doraemon 定制（原自定义 Body 第 12 项原生搬入）：丢包柱用参考站渐变色，
// 柱高统一；平时 62.5% 高居中，hover 同色相更饱和并长到满高（约 1.6 倍），
// 不变白。无数据为浅灰。

export function QualityBars({ buckets, redrawKey, height = PING_BAR_STRIP_HEIGHT, fillWidth = false, onHoverIndex }: QualityBarsProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // Doraemon 定制：丢包柱子色标来自主题设置「丢包柱子配色」，留空回落内置默认。
  const { lossBarStops, timeoutBarColor } = useThemeSettings();
  const bars = useMemo(
    () => {
      // CSS 色变化时需要重新解析预计算的 canvas 色值。
      void redrawKey;
      return buckets.map((bucket) => {
        const hasBucketValue =
          bucket.loss != null && Number.isFinite(bucket.loss) && bucket.total > 0;
        return {
          active: hasBucketValue,
          index: bucket.index,
          tone: safeCanvasColor(hasBucketValue ? lossBarColor(bucket.loss, lossBarStops, timeoutBarColor) : "var(--progress-bg)"),
        };
      });
    },
    [buckets, redrawKey, lossBarStops, timeoutBarColor],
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

      bars.forEach(({ active, tone, index }, position) => {
        const hovered = index === hoveredIndex;
        const barHeight = Math.min(height, hovered ? PING_BAR_HOVER_HEIGHT : PING_BAR_HEIGHT);
        const x = offset + position * (barWidth + gap);
        const y = (height - barHeight) / 2;
        ctx.globalAlpha = active ? 0.94 : 0.42;
        ctx.fillStyle = active ? (hovered ? saturateColor(tone) : tone) : inactiveColor;
        fillRoundedRect(ctx, x, y, barWidth, barHeight, PING_BAR_RADIUS);
      });

      ctx.globalAlpha = 1;
    },
    [bars, hoveredIndex, fillWidth],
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
