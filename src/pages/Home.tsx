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
      try {
        sessionStorage.setItem(HOME_SCROLL_KEY, String(window.scrollY));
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
    // 卡片异步渲染，高度不够时逐帧重试，最多约 2 秒。
    let tries = 0;
    let raf = 0;
    const attempt = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.min(target, Math.max(max, 0)));
      if (max < target && tries++ < 120) raf = requestAnimationFrame(attempt);
    };
    raf = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(raf);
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
