import { memo } from "react";

type TextDiff = {
  prefix: string;
  previous: string;
  next: string;
  suffix: string;
};

export function diffText(previous: string, next: string): TextDiff {
  let prefixLength = 0;
  const maxPrefix = Math.min(previous.length, next.length);
  while (prefixLength < maxPrefix && previous[prefixLength] === next[prefixLength]) {
    prefixLength += 1;
  }

  let suffixLength = 0;
  const maxSuffix = Math.min(previous.length - prefixLength, next.length - prefixLength);
  while (
    suffixLength < maxSuffix &&
    previous[previous.length - 1 - suffixLength] === next[next.length - 1 - suffixLength]
  ) {
    suffixLength += 1;
  }

  return {
    prefix: next.slice(0, prefixLength),
    previous: previous.slice(prefixLength, suffixLength ? previous.length - suffixLength : undefined),
    next: next.slice(prefixLength, suffixLength ? next.length - suffixLength : undefined),
    suffix: suffixLength ? next.slice(-suffixLength) : "",
  };
}

/**
 * v1.0.43 性能：数字滚动动画彻底取消，数值直接显示。
 * 此前每次数值变化都 setState 建三层 span + 360ms transform 动画 +
 * 定时器收尾，32 卡×多数值每 2s tick 成批触发，是本地二分实测的
 * 单项最大卡顿贡献（关掉平均帧 31.2→25.5ms）；限并发 6 后探针
 * 长任务仍 118/60s。直接显示后每 tick 只剩文本节点更新，
 * 数值始终准确；唯一可感知变化是数字不再滚动。
 */
export const AnimatedValue = memo(function AnimatedValue({
  text,
  className,
  ariaLabel,
}: {
  text: string;
  className?: string;
  ariaLabel?: string;
}) {
  // v1.0.45 性能：无 class/aria 时直接返回文本节点，不再每数值多一层 span
  // （32 卡×多数值，DOM 少数百节点，tick 时少一层 reconcile）。视觉不变。
  if (!className && !ariaLabel) return text;
  return (
    <span className={className} aria-label={ariaLabel}>
      {text}
    </span>
  );
});
