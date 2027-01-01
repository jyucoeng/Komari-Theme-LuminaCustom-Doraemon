import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import { App } from "./App";

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("#root not found");
const root = rootEl;

/**
 * MiSans CSS 在首屏渲染后尽快加载；unicode-range 仍只下载页面实际使用的字形。
 */
function loadThemeFonts() {
  const run = () => {
    void import("subsetted-fonts/MiSans-VF/MiSans-VF.css");
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(run, { timeout: 1200 });
  } else {
    window.setTimeout(run, 300);
  }
}

async function bootstrap() {
  if (
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("mock") === "1"
  ) {
    const { installDevMockApi } = await import("./dev/mockApi");
    installDevMockApi();
  }

  // TEMP-PERF-PROBE 临时性能探针已停用（Voitenko 2026-12-24 决定性能就这样）：
  // 入口注释掉后探针不运行、不进 dist；src/dev/perfProbe.ts 文件保留，
  // 需要再测时取消下面注释即可恢复 ?perf=1 探针。
  // if (new URLSearchParams(window.location.search).get("perf") === "1") {
  //   const { startPerfProbe } = await import("./dev/perfProbe");
  //   startPerfProbe();
  // }

  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  loadThemeFonts();
}

// Doraemon 定制 v1.0.84：快速滚动时 33 张玻璃卡 backdrop 合成跟不上，
// 节点块会整块消失。滚动中给 html 加 is-scrolling，CSS 临时关卡片
// backdrop 并加深底色（块始终在），停稳 150ms 后恢复玻璃。
function bindScrollGlassGuard() {
  let timer: number | null = null;
  window.addEventListener(
    "scroll",
    () => {
      document.documentElement.classList.add("is-scrolling");
      if (timer != null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        document.documentElement.classList.remove("is-scrolling");
      }, 150);
    },
    { passive: true, capture: true },
  );
}
bindScrollGlassGuard();

void bootstrap();
