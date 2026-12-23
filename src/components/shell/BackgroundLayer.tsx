import { useEffect } from "react";
import { usePreferences } from "@/hooks/usePreferences";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import {
  applyBackgroundCache,
  buildBackgroundCache,
  persistBackgroundCache,
} from "@/utils/background";

/** 同步背景 CSS 变量和首帧缓存；实际背景由 body 伪元素绘制。 */
export function BackgroundLayer() {
  const { resolvedAppearance } = usePreferences();
  const {
    enableBackgroundImage,
    backgroundImage,
    backgroundImageMobile,
    backgroundAlignment,
    backgroundColorLight,
    backgroundColorDark,
    metricLabelColorLight,
    metricLabelColorDark,
    metricValueColorLight,
    metricValueColorDark,
    fontScalePct,
    cardRadiusPx,
    metricBarHeightPx,
    motionDurationMs,
    surfaceOpacity,
    overviewOpacity,
    glassBlur,
    isReady,
  } = useThemeSettings();

  useEffect(() => {
    if (!isReady) return;
    const cache = buildBackgroundCache({
      enableBackgroundImage,
      backgroundImage,
      backgroundImageMobile,
      backgroundAlignment,
      surfaceOpacity,
      overviewOpacity,
      glassBlur,
    });
    persistBackgroundCache(cache);
    applyBackgroundCache(cache, resolvedAppearance);
    // Doraemon 定制：玻璃变量不依赖背景图开关，关背景图时自定义不透明度/模糊仍生效。
    const root = document.documentElement;
    root.style.setProperty("--surface-alpha", String(surfaceOpacity));
    root.style.setProperty("--glass-overview-alpha", String(overviewOpacity));
    root.style.setProperty("--glass-blur", `${glassBlur}px`);
    // Doraemon 定制 v1.0.5：背景色兜底变量（无图/加载中/失败时 html 底色+渐变层）。
    root.style.setProperty("--bg-color-light", backgroundColorLight);
    root.style.setProperty("--bg-color-dark", backgroundColorDark);
    // Doraemon 定制：指标文字/数值颜色浅深注入；全局字号缩放走 zoom（px 字号一并缩放）。
    root.style.setProperty("--metric-label-light", metricLabelColorLight);
    root.style.setProperty("--metric-label-dark", metricLabelColorDark);
    root.style.setProperty("--metric-value-light", metricValueColorLight);
    root.style.setProperty("--metric-value-dark", metricValueColorDark);
    root.style.setProperty("zoom", String(fontScalePct / 100));
    // Doraemon 定制：卡片圆角/指标条高/动画时长（快慢档按比例派生）。
    root.style.setProperty("--card-radius", `${cardRadiusPx}px`);
    root.style.setProperty("--metric-bar-height", `${metricBarHeightPx}px`);
    root.style.setProperty("--motion-duration-normal", `${motionDurationMs}ms`);
    root.style.setProperty("--motion-duration-fast", `${Math.round(motionDurationMs * 0.64)}ms`);
    root.style.setProperty("--motion-duration-slow", `${Math.round(motionDurationMs * 1.45)}ms`);
    root.style.setProperty("--motion-duration-instant", `${Math.round(motionDurationMs * 0.36)}ms`);
  }, [
    isReady,
    enableBackgroundImage,
    backgroundImage,
    backgroundImageMobile,
    backgroundAlignment,
    backgroundColorLight,
    backgroundColorDark,
    metricLabelColorLight,
    metricLabelColorDark,
    metricValueColorLight,
    metricValueColorDark,
    fontScalePct,
    cardRadiusPx,
    metricBarHeightPx,
    motionDurationMs,
    surfaceOpacity,
    overviewOpacity,
    glassBlur,
    resolvedAppearance,
  ]);

  return null;
}
