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
  }, [
    isReady,
    enableBackgroundImage,
    backgroundImage,
    backgroundImageMobile,
    backgroundAlignment,
    backgroundColorLight,
    backgroundColorDark,
    surfaceOpacity,
    overviewOpacity,
    glassBlur,
    resolvedAppearance,
  ]);

  return null;
}
