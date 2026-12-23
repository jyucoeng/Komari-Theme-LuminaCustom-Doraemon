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
  }, [
    isReady,
    enableBackgroundImage,
    backgroundImage,
    backgroundImageMobile,
    backgroundAlignment,
    surfaceOpacity,
    overviewOpacity,
    glassBlur,
    resolvedAppearance,
  ]);

  return null;
}
