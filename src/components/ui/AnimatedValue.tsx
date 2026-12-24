import { memo, useEffect, useRef, useState } from "react";
import { useMotionSettings } from "@/components/ui/MotionSettings";

type TextDiff = {
  prefix: string;
  previous: string;
  next: string;
  suffix: string;
};

type Transition = TextDiff & {
  revision: number;
  direction: 1 | -1;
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

function numericDirection(previous: string, next: string): 1 | -1 {
  const parse = (value: string) => {
    const normalized = value.replace(/,/g, "");
    const match = normalized.match(/[-+]?\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : Number.NaN;
  };
  const before = parse(previous);
  const after = parse(next);
  if (Number.isFinite(before) && Number.isFinite(after) && before !== after) {
    return after > before ? 1 : -1;
  }
  return 1;
}

// v1.0.42 性能：去掉逐数值 IntersectionObserver——每卡多个数值各观察一个
// 元素，全页数百个观察目标让 IO computeIntersections 成为长任务构成
// （本地 trace 840ms/20s）。屏外卡已由 NodeGrid live 冻结不重渲染，
// 这里只剩 document.hidden + reduced-motion 两道门。
let reducedMotionQuery: MediaQueryList | null = null;
function canAnimate(node: Element | null) {
  if (!node || document.hidden) return false;
  reducedMotionQuery ??= window.matchMedia("(prefers-reduced-motion: reduce)");
  return !reducedMotionQuery.matches;
}

const ROLL_ANIMATION_FALLBACK_MS = 420;

// v1.0.42 性能：同屏数字滚动动画并发上限 24→6。本地二分实测（4x 节流、
// 自动滚动）关掉滚动动画平均帧 31.2→25.5ms、p95 100→67ms，是单项最大
// 贡献；保留 6 个滚动保留动效感，其余直接显示新值，数值始终准确。
const MAX_CONCURRENT_ROLLS = 6;
let activeRolls = 0;

/** A direction-aware, interruption-friendly rolling transition for changed text only. */
export const AnimatedValue = memo(function AnimatedValue({
  text,
  className,
  ariaLabel,
}: {
  text: string;
  className?: string;
  ariaLabel?: string;
}) {
  const { dataAnimations } = useMotionSettings();
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const renderedTextRef = useRef(text);
  const timerRef = useRef<number | null>(null);
  const countedRef = useRef(false);
  const releaseRoll = () => { if (countedRef.current) { countedRef.current = false; activeRolls = Math.max(0, activeRolls - 1); } };
  const [transition, setTransition] = useState<Transition | null>(null);

  useEffect(() => {
    const previous = renderedTextRef.current;
    renderedTextRef.current = text;
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    releaseRoll();

    if (previous === text || !dataAnimations || !canAnimate(hostRef.current) || activeRolls >= MAX_CONCURRENT_ROLLS) {
      timerRef.current = null;
      setTransition(null);
      return;
    }

    activeRolls += 1;
    countedRef.current = true;
    const diff = diffText(previous, text);
    setTransition((current) => ({
      ...diff,
      direction: numericDirection(previous, text),
      revision: (current?.revision ?? 0) + 1,
    }));
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      releaseRoll();
      setTransition(null);
    }, ROLL_ANIMATION_FALLBACK_MS);
  }, [dataAnimations, text]);

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      releaseRoll();
    },
    [],
  );

  const hostClassName = `native-roll-value${className ? ` ${className}` : ""}`;

  if (!dataAnimations || !transition) {
    return <span ref={hostRef} className={hostClassName}>{text}</span>;
  }

  const finishTransition = () => {
    const revision = transition.revision;
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    releaseRoll();
    setTransition((current) => current?.revision === revision ? null : current);
  };

  return (
    <span
      ref={hostRef}
      className={hostClassName}
      aria-label={ariaLabel ?? text}
      data-direction={transition.direction > 0 ? "up" : "down"}
    >
      <span aria-hidden>{transition.prefix}</span>
      <span className="native-roll-value-change" aria-hidden>
        <span className="native-roll-value-measure">{transition.next || "\u00A0"}</span>
        <span key={`old-${transition.revision}`} className="native-roll-value-old">
          {transition.previous || "\u00A0"}
        </span>
        <span
          key={`new-${transition.revision}`}
          className="native-roll-value-new"
          onAnimationEnd={finishTransition}
        >
          {transition.next || "\u00A0"}
        </span>
      </span>
      <span aria-hidden>{transition.suffix}</span>
    </span>
  );
});
