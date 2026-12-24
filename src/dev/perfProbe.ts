// TEMP-PERF-PROBE 临时性能探针（v1.0.41 引入，优化验证完成后整文件删除）。
// 仅 URL 带 ?perf=1 时由 main.tsx 动态 import 启动；不带参数零运行、零开销。
// 采集 60 秒「可见且聚焦」时间的帧间隔 + longtask + 内存，期间自动滚动/悬停
// 模拟真实使用；页面被遮挡/切后台/失焦时暂停采集并延长，直到凑满 60 秒可见
// 时间（v1.0.43 复测曾因遮挡 rAF 节流得到 avg183ms 的不可比数据）。
// 结束后结果 JSON 显示在右下角 overlay，并挂 window.__perfResult + console.log。

declare global {
  interface Window {
    __perfResult?: Record<string, unknown>;
  }
}

const DURATION_MS = 60_000;

export function startPerfProbe() {
  const frames: number[] = [];
  const longTasks: number[] = [];
  let visibleMs = 0;
  let pauseCount = 0;
  let paused = false;
  let last = performance.now();
  let lastVisibleTick = last;
  let finished = false;

  const isActive = () => document.visibilityState === "visible" && document.hasFocus();

  try {
    new PerformanceObserver((list) => {
      if (!isActive()) return;
      for (const e of list.getEntries()) longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ["longtask"] });
  } catch {
    /* longtask 不支持时只测帧 */
  }

  const overlay = document.createElement("div");
  overlay.id = "temp-perf-probe";
  overlay.style.cssText =
    "position:fixed;right:12px;bottom:12px;z-index:99999;background:rgba(0,0,0,.85);color:#0f0;" +
    "font:12px/1.5 monospace;padding:10px 12px;border-radius:8px;max-width:420px;white-space:pre-wrap;word-break:break-all";
  overlay.textContent = "perf probe running 60s visible…";
  document.body.appendChild(overlay);

  // 自动滚动上下 + 悬停卡片，模拟真实使用（每 600ms 一步；暂停时不推进，
  // 保证滚动节奏按可见时间计，与历史数据可比）。
  let step = 0;
  const scroller = document.scrollingElement ?? document.documentElement;
  const drive = window.setInterval(() => {
    if (!isActive()) return;
    step += 1;
    const max = scroller.scrollHeight - window.innerHeight;
    const phase = (step % 20) / 20;
    const target = phase < 0.5 ? max * phase * 2 : max * (1 - (phase - 0.5) * 2);
    window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
    const cards = document.querySelectorAll(".server-card,.compact-node-card,.mini-node-card");
    const card = cards[step % Math.max(cards.length, 1)];
    card?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
  }, 600);

  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearInterval(drive);
    window.clearInterval(countdown);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    const sorted = frames.slice(5).sort((a, b) => a - b);
    const pct = (q: number) => Math.round(sorted[Math.floor(sorted.length * q)] ?? 0);
    const visibleSec = Math.round(visibleMs / 1000);
    const longTotal = longTasks.reduce((a, b) => a + b, 0);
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
      长任务总时长ms: longTotal,
      每秒长任务数: +(longTasks.length / Math.max(visibleSec, 1)).toFixed(2),
      最长任务ms: Math.max(0, ...longTasks),
      可见时长s: visibleSec,
      暂停次数: pauseCount,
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
  };

  const loop = (t: number) => {
    if (finished) return;
    if (isActive()) {
      if (paused) {
        paused = false;
        last = t;
        lastVisibleTick = t;
      } else {
        frames.push(t - last);
        visibleMs += t - lastVisibleTick;
        last = t;
        lastVisibleTick = t;
      }
      if (visibleMs >= DURATION_MS) {
        finish();
        return;
      }
    } else if (!paused) {
      paused = true;
      pauseCount += 1;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  const countdown = window.setInterval(() => {
    if (finished) return;
    const remain = Math.max(0, Math.ceil((DURATION_MS - visibleMs) / 1000));
    overlay.textContent =
      `perf probe ${paused ? "PAUSED (hidden/unfocused) " : ""}visible remain ${remain}s… ` +
      `frames=${frames.length} long=${longTasks.length} pauses=${pauseCount}`;
  }, 1000);
}
