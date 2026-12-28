import { memo, type CSSProperties } from "react";
import { clsx } from "clsx";
import type { NodePingSeries } from "@/hooks/useNodeCardModel";
// Doraemon 定制 v1.0.49：标签底部色条与延迟柱子统一按延迟着色
// （此前按丢包：293ms 柱子玫红、底线却因丢包低是绿色，自相矛盾）。
// 色标读主题设置「延迟柱子配色」，与下方延迟柱子同色；丢包仍看胶囊
// 里的丢包百分比文字与丢包柱子。
import { latencyBarColor, type LatencyBarStop } from "@/utils/metricTone";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { formatNumber } from "@/utils/format";

// 「真的在丢包」的判定阈值:只用于列表 dense 模式(无延迟样本时改显丢包)
// 和 data-loss 状态分类。大卡/小视图/mini 胶囊始终显示丢包数值,含 0%
// (v1.0.59:此前 <0.05% 不渲染,用户以为丢包率缺失;v1.0.60 整数去小数点)。
const LOSS_TEXT_THRESHOLD = 0.05;

export function densePingValue(
  lastValue: number | null | undefined,
  loss: number | null | undefined,
): { text: string; asLoss: boolean } {
  const hasLoss = loss != null && Number.isFinite(loss) && loss >= LOSS_TEXT_THRESHOLD;
  if (lastValue == null && hasLoss && loss != null) {
    return { text: `${formatNumber(loss)}%`, asLoss: true };
  }
  return {
    text: lastValue != null ? formatNumber(lastValue) : "--",
    asLoss: false,
  };
}

export function pingTaskStripColor(
  lastValue: number | null | undefined,
  loss: number | null | undefined,
  stops: readonly LatencyBarStop[],
  timeoutBarColor?: string,
) {
  // 有延迟样本：与延迟柱子同色（统一口径）。
  if (lastValue != null && Number.isFinite(lastValue) && lastValue >= 0) {
    return latencyBarColor(lastValue, stops);
  }
  // 无延迟样本但全丢：深红（同超时/全丢柱）；其余无数据用轨道色。
  if (loss != null && Number.isFinite(loss) && loss >= 100) {
    return timeoutBarColor ?? "var(--progress-bg)";
  }
  return "var(--progress-bg)";
}

// 节点绑定了多个首页 Ping 任务时(最多 3 个,典型场景是三网延迟)渲染的任务标签行。
// 三个任务的当前延迟同时可见,点击某个标签把下方的延迟/丢包柱状图切换到该任务。
//
// 每个标签底部常驻一条延迟色条(与下方延迟柱子同色,v1.0.49 起统一口径,
// 不再按丢包着色)。大卡/小视图/mini 始终在延迟后显示丢包百分比,含 0%,
// 无数据显 --%(不编造 0);列表 dense 不占列,见下方 dense 说明。
//
// 只在 pingSeries.length > 1 时渲染:单任务卡片的视觉与改动前完全一致。
// dense is the list layout: loss percent does not take a column (the bar and
// data-loss stay). A missing latency sample shows the loss percent instead
// of "--ms 100%", which was widening every chip.
// v1.0.44 性能：按显示值 memo——pingSeries 每 tick 都是新数组/新对象，
// 但延迟/丢包原始值没变时跳过整行胶囊重渲染。
// onSelect 各调用方均为 setState 派生稳定引用，不参与比较。
function pingTaskTabsPropsEqual(
  prev: Parameters<typeof PingTaskTabsInner>[0],
  next: Parameters<typeof PingTaskTabsInner>[0],
) {
  if (
    prev.activeIndex !== next.activeIndex ||
    prev.size !== next.size ||
    prev.dense !== next.dense ||
    prev.view !== next.view ||
    prev.series.length !== next.series.length
  ) {
    return false;
  }
  return prev.series.every((entry, index) => {
    const other = next.series[index];
    return (
      entry.taskId === other.taskId &&
      entry.label === other.label &&
      entry.latencyColor === other.latencyColor &&
      entry.lossColor === other.lossColor &&
      entry.ping.lastValue === other.ping.lastValue &&
      entry.ping.loss === other.ping.loss
    );
  });
}

export const PingTaskTabs = memo(PingTaskTabsInner, pingTaskTabsPropsEqual);

function PingTaskTabsInner({
  series,
  activeIndex,
  onSelect,
  size = "regular",
  dense = false,
  view = "large",
}: {
  series: NodePingSeries[];
  activeIndex: number;
  onSelect: (index: number) => void;
  size?: "regular" | "small";
  dense?: boolean;
  // Doraemon 定制：所在视图，大卡/小视图/mini/列表各有单独的三网胶囊开关。
  view?: "large" | "compact" | "mini" | "list";
}) {
  const settings = useThemeSettings();
  const { latencyBarStops, timeoutBarColor } = settings;
  // Doraemon 定制：对应视图的「显示三网胶囊」开关关闭时隐藏整行胶囊，
  // 下方延迟/丢包图仍按当前选中的任务展示，不受影响。
  const showPingTaskTabs =
    view === "compact"
      ? settings.showPingTaskTabsCompact
      : view === "mini"
        ? settings.showPingTaskTabsMini
        : view === "list"
          ? settings.showPingTaskTabsList
          : settings.showPingTaskTabsLarge;
  if (!showPingTaskTabs || series.length < 2) return null;

  return (
    <div
      className="ping-task-tabs"
      data-size={size}
      data-dense={dense || undefined}
      data-count={series.length}
      role="tablist"
      aria-label="延迟任务"
      style={{ "--ping-task-count": series.length } as CSSProperties}
    >
      {series.map((entry, index) => {
        const active = index === activeIndex;
        const { lastValue, loss } = entry.ping;
        const hasLoss = loss != null && Number.isFinite(loss) && loss >= LOSS_TEXT_THRESHOLD;
        const lossValid = loss != null && Number.isFinite(loss) && loss >= 0;
        const lossState = !lossValid ? "none" : hasLoss ? "high" : "ok";
        const denseValue = densePingValue(lastValue, loss);
        const showLossAsValue = dense && denseValue.asLoss;
        const valueText = dense
          ? denseValue.text
          : lastValue != null
            ? formatNumber(lastValue)
            : "--";
        const valueColor = showLossAsValue
          ? entry.lossColor
          : lastValue != null
            ? entry.latencyColor
            : undefined;
        const lossText =
          loss == null || !Number.isFinite(loss) || loss < 0 ? "无数据" : `${formatNumber(loss)}%`;
        const summary = `${entry.label}，延迟 ${
          lastValue != null ? `${valueText} 毫秒` : "无样本"
        }，丢包 ${lossText}`;
        return (
          <button
            key={entry.taskId ?? index}
            type="button"
            role="tab"
            tabIndex={-1}
            aria-selected={active}
            aria-label={summary}
            className={clsx("ping-task-tab", active && "is-active")}
            data-loss={lossState}
            style={
              {
                "--ping-task-strip": pingTaskStripColor(
                  lastValue,
                  loss,
                  latencyBarStops,
                  timeoutBarColor,
                ),
              } as CSSProperties
            }
            title={`${entry.label} · 延迟 ${
              lastValue != null ? `${valueText} ms` : "无样本"
            } · 丢包 ${lossText}`}
            onClick={(event) => {
              // 列表视图里整行是一个 <Link>,不拦截会连带跳转到详情页。
              event.preventDefault();
              event.stopPropagation();
              onSelect(index);
            }}
          >
            <span className="ping-task-tab-label">{entry.label}</span>
            <span className="ping-task-tab-value tabular" style={{ color: valueColor }}>
              {valueText}
              {!showLossAsValue && <small>ms</small>}
            </span>
            {!dense && (
              <span
                className="ping-task-tab-loss tabular"
                style={lossValid ? { color: entry.lossColor } : undefined}
              >
                {lossValid ? formatNumber(loss) : "--"}
                <small>%</small>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
