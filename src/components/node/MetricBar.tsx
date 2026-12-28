import { memo, type CSSProperties, type ReactNode } from "react";
import { clamp01, metricBarPaint } from "./nodeCardShared";
import { UnlimitedText } from "./UnlimitedSymbol";
import { useThemeSettings } from "@/hooks/useThemeSettings";

interface MetricBarProps {
  icon: ReactNode;
  label: string;
  /** Doraemon 定制：标签旁弱化小字（如流量口径英文原始值「max」），空则不显示。 */
  labelNote?: string;
  /** Doraemon 定制：labelNote 的中文全称（如「取最大」），供 title/aria 使用。 */
  labelNoteTitle?: string;
  valueText: string;
  /** v1.0.64：数值悬停说明（如流量 ∞ 的「无限流量」），同时供 aria 读出。 */
  valueTitle?: string;
  unit?: string;
  detailText?: string;
  /** v1.0.64：副信息悬停说明，缺省用 detailText 本身。 */
  detailTitle?: string;
  fraction: number; // 0..1
  paint: string; // 填充色 (CSS color)
}

type MetricTrackStyle = CSSProperties & {
  "--metric-track-color": string;
  "--metric-track-fill": string;
};

/**
 * 大卡指标条：CSS 分段轨代替 canvas。
 * 视觉对齐小卡 CompactGauge（18 段 + hard-stop 填充），避免每卡再挂 4 块 canvas。
 */
export const MetricBar = memo(function MetricBar({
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
}: MetricBarProps) {
  const clamped = clamp01(fraction);
  // Doraemon 定制：变红阈值读主题设置（默认 90%），四视图统一。
  const { metricBarRedThresholdPct } = useThemeSettings();
  const style: MetricTrackStyle = {
    "--metric-track-color": metricBarPaint(paint, clamped, metricBarRedThresholdPct),
    "--metric-track-fill": `${(Math.round(clamped * 18) / 18) * 100}%`, // v1.0.42：填充按 18 段量化，段内变化不改样式不重绘（视觉本就是分段）
  };
  const valueLabel = valueTitle ?? `${valueText}${unit ?? ""}`;
  // Doraemon 定制：可见标签是英文原始值，aria 读中文全称。
  const labelText = labelNote ? `${label} · ${labelNoteTitle ?? labelNote}` : label;
  const meterLabel = detailText ? `${labelText} ${valueLabel}，${detailText}` : `${labelText} ${valueLabel}`;

  return (
    <div className="metric-item">
      <div className="flex justify-between items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5 metric-label-text text-[var(--metric-label-color)] flex-shrink-0">
          <span aria-hidden>{icon}</span>
          <span className="text-[11px] font-medium tracking-[0.02em]">{label}</span>
          {/* Doraemon 定制：口径小标签弱化显示，不挤压右侧百分比。 */}
          {labelNote && (
            <span className="metric-label-note" title={labelNoteTitle}>
              · {labelNote}
            </span>
          )}
        </div>
        <div title={valueTitle} className="tabular text-[13px] metric-value-text text-[var(--metric-value-color)] whitespace-nowrap overflow-hidden text-ellipsis max-w-full text-right">
          <span className="font-semibold"><UnlimitedText text={valueText} /></span>
          {unit && (
            <span className="ml-[1px] text-[11px] text-[var(--text-tertiary)]">{unit}</span>
          )}
        </div>
      </div>
      {/* Doraemon 定制：副信息（含 CPU 下负载三值）统一普通文字色，不单独变色。 */}
      <div
        className="metric-detail"
        title={detailTitle ?? detailText}
        data-empty={detailText ? "false" : "true"}
        aria-hidden={detailText ? undefined : true}
      >
        {detailText ? <UnlimitedText text={detailText} /> : "\u00A0"}
      </div>
      <div
        className="metric-track"
        style={style}
        role="meter"
        aria-label={meterLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
      />
    </div>
  );
}, (prev, next) =>
  // v1.0.43 性能：按显示值比较——icon 元素每 tick 新建不参与比较，
  // fraction 按 18 段量化后相同且文本/颜色不变时跳过重渲染。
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
