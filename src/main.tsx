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

// Doraemon 定制 v1.0.85：去掉 v1.0.84 滚动中临时实底——底色在玻璃与
// 88% 实底间反复切换，画面不停闪烁。快速滚动显示不完全的真因是延迟条
// 屏外不画（v1.0.83 已全部预画），不再动卡片底色/backdrop。

void bootstrap();
