// TEMP-PERF-PROBE 临时性能探针（v1.0.41 引入，优化验证完成后整文件删除）。
// 仅 URL 带 ?perf=1 时由 main.tsx 动态 import 启动；不带参数零运行、零开销。
// 60 秒采集帧间隔 + longtask + 内存，期间自动滚动/悬停模拟真实使用，
// 结束后结果 JSON 显示在右下角 overlay，并挂 window.__perfResult + console.log。

declare global {
  interface Window {
    __perfResult?: Record<string, unknown>;
  }
}

export function startPerfProbe() {
  const frames: number[] = [];
  const longTasks: number[] = [];
  let last = performance.now();
  const loop = (t: number) => {
    frames.push(t - last);
    last = t;
    if (t - start < DURATION_MS) requestAnimationFrame(loop);
  };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ["longtask"] });
  } catch {
    /* longtask 不支持时只测帧 */
  }

  const DURATION_MS = 60_000;
  const start = performance.now();
  requestAnimationFrame(loop);

  // 自动滚动上下 + 悬停卡片，模拟真实使用（探针自身开销：每 600ms 一次）。
  let step = 0;
  const scroller = document.scrollingElement ?? document.documentElement;
  const drive = window.setInterval(() => {
    step += 1;
    const max = scroller.scrollHeight - window.innerHeight;
    const phase = (step % 20) / 20;
    const target = phase < 0.5 ? max * phase * 2 : max * (1 - (phase - 0.5) * 2);
    window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
    const cards = document.querySelectorAll(".server-card,.compact-node-card,.mini-node-card");
    const card = cards[step % Math.max(cards.length, 1)];
    card?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  }, 600);

  const overlay = document.createElement("div");
  overlay.id = "temp-perf-probe";
  overlay.style.cssText =
    "position:fixed;right:12px;bottom:12px;z-index:99999;background:rgba(0,0,0,.85);color:#0f0;" +
    "font:12px/1.5 monospace;padding:10px 12px;border-radius:8px;max-width:420px;white-space:pre-wrap;word-break:break-all";
  overlay.textContent = "perf probe running 60s…";
  document.body.appendChild(overlay);
  const countdown = window.setInterval(() => {
    const remain = Math.max(0, Math.ceil((DURATION_MS - (performance.now() - start)) / 1000));
    overlay.textContent = `perf probe running ${remain}s… frames=${frames.length} long=${longTasks.length}`;
  }, 1000);

  window.setTimeout(() => {
    window.clearInterval(drive);
    window.clearInterval(countdown);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    const sorted = frames.slice(5).sort((a, b) => a - b);
    const pct = (q: number) => Math.round(sorted[Math.floor(sorted.length * q)] ?? 0);
    const result = {
      帧数: sorted.length,
      平均帧ms: +(sorted.reduce((a, b) => a + b, 0) / Math.max(sorted.length, 1)).toFixed(1),
      p50: pct(0.5),
      p95: pct(0.95),
      p99: pct(0.99),
      最大帧ms: Math.round(sorted[sorted.length - 1] ?? 0),
      超50ms帧: sorted.filter((x) => x > 50).length,
      超100ms帧: sorted.filter((x) => x > 100).length,
      长任务数: longTasks.length,
      最长任务ms: Math.max(0, ...longTasks),
      内存MB:
        "memory" in performance
          ? Math.round(
              (performance as Performance & { memory: { usedJSHeapSize: number } }).memory
                .usedJSHeapSize / 1048576,
            )
          : null,
      卡片数: document.querySelectorAll(".server-card,.compact-node-card,.mini-node-card").length,
      骨架块数: document.querySelectorAll(".skeleton-block").length,
      动画数: document.getAnimations().length,
    };
    window.__perfResult = result;
    console.log("[perf-probe]", JSON.stringify(result));
    overlay.textContent = JSON.stringify(result);
  }, DURATION_MS);
}
