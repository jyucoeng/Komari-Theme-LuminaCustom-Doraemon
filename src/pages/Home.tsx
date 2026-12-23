import { useEffect, useState } from "react";
import { NodeGrid } from "@/components/node/NodeGrid";
import { FloatingControls } from "@/components/shell/FloatingControls";
import { useNodeStoreStatus } from "@/hooks/useNode";
import { useThemeSettings } from "@/hooks/useThemeSettings";


// Doraemon 定制 v1.0.6：详情返回主页恢复滚动位置——离开主页时存位置+恢复标记，
// 回来后等卡片渲染出高度再滚回去（筛选/视图本就保持）；刷新主页不恢复。
const HOME_SCROLL_KEY = "komari:home-scroll";
const HOME_SCROLL_RESTORE_KEY = "komari:home-scroll-restore";

function useHomeScrollRestore(ready: boolean) {
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        try { sessionStorage.setItem(HOME_SCROLL_KEY, String(window.scrollY)); } catch { /* 忽略 */ }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      // 只置恢复标记，不再存 scrollY：卸载时路由可能已把页面滚回顶部，
      // 这时存会把真实位置冲成 0 附近（返回偏差一屏的根源）；真实位置
      // 已由滚动监听逐帧存好。
      try {
        sessionStorage.setItem(HOME_SCROLL_RESTORE_KEY, "1");
      } catch { /* 忽略 */ }
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let target = 0;
    try {
      if (sessionStorage.getItem(HOME_SCROLL_RESTORE_KEY) !== "1") return;
      sessionStorage.removeItem(HOME_SCROLL_RESTORE_KEY);
      target = Number(sessionStorage.getItem(HOME_SCROLL_KEY)) || 0;
    } catch { return; }
    if (target <= 0) return;
    // 精确恢复：高度不够时不先滚到钳制位置（会触发滚动监听把目标冲掉），
    // 等高度够了再一次滚到目标；之后布局继续长高（地图/背景/卡片）会把
    // 位置顶偏，逐帧校正到目标，高度连续 12 帧稳定或用户主动滚动即停，
    // 最多约 3 秒。
    let tries = 0;
    let stable = 0;
    let lastHeight = -1;
    let raf = 0;
    let cancelled = false;
    const stop = () => { cancelled = true; cancelAnimationFrame(raf); };
    const attempt = () => {
      if (cancelled) return;
      const height = document.documentElement.scrollHeight;
      const max = height - window.innerHeight;
      if (max >= target) {
        if (Math.abs(window.scrollY - target) > 1) window.scrollTo(0, target);
        stable = height === lastHeight ? stable + 1 : 0;
        lastHeight = height;
        if (stable >= 12) return;
      }
      if (tries++ < 180) raf = requestAnimationFrame(attempt);
    };
    raf = requestAnimationFrame(attempt);
    window.addEventListener("wheel", stop, { passive: true, once: true });
    window.addEventListener("touchmove", stop, { passive: true, once: true });
    window.addEventListener("keydown", stop, { once: true });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [ready]);
}

function HomeDashboard() {
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const themeSettings = useThemeSettings();
  const { hydrated: storeHydrated } = useNodeStoreStatus();
  const homeReady = themeSettings.isReady && storeHydrated;
  useHomeScrollRestore(homeReady);

  return (
    <div
      className={`home-dashboard relative pb-2${controlsExpanded ? " is-controls-expanded" : ""}`}
    >
      {homeReady && <FloatingControls onExpandedChange={setControlsExpanded} />}
      <NodeGrid />
    </div>
  );
}

export function Home() {
  return <HomeDashboard />;
}
