import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const homeCss = readFileSync(new URL("../home.css", import.meta.url), "utf8");
const miniCss = readFileSync(new URL("../mini-node-card.css", import.meta.url), "utf8");
const compactCss = readFileSync(new URL("../compact-node-card.css", import.meta.url), "utf8");
const nodeCardCss = readFileSync(new URL("../node-card.css", import.meta.url), "utf8");
const nodeListCss = readFileSync(new URL("../node-list.css", import.meta.url), "utf8");
const surfaceCss = readFileSync(new URL("../surface.css", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../../pages/Home.tsx", import.meta.url), "utf8");
const controlsSource = readFileSync(
  new URL("../../components/shell/FloatingControls.tsx", import.meta.url),
  "utf8",
);
const miniSource = readFileSync(
  new URL("../../components/node/MiniNodeCard.tsx", import.meta.url),
  "utf8",
);
const nodeGridSource = readFileSync(
  new URL("../../components/node/NodeGrid.tsx", import.meta.url),
  "utf8",
);
const worldMapSource = readFileSync(
  new URL("../../components/node/WorldMapCard.tsx", import.meta.url),
  "utf8",
);
const appShellSource = readFileSync(
  new URL("../../components/shell/AppShell.tsx", import.meta.url),
  "utf8",
);
const routerSource = readFileSync(new URL("../../router.tsx", import.meta.url), "utf8");
const todayMetricSource = readFileSync(
  new URL("../../components/today/TodayMetricPage.tsx", import.meta.url),
  "utf8",
);
const useAuthSource = readFileSync(new URL("../../hooks/useAuth.ts", import.meta.url), "utf8");
const wsStoreSource = readFileSync(new URL("../../services/wsStore.ts", import.meta.url), "utf8");
const queryClientSource = readFileSync(
  new URL("../../services/queryClient.ts", import.meta.url),
  "utf8",
);

describe("home responsive layout contracts", () => {
  it("keeps the brand title bar free of the glass effect", () => {
    // Doraemon 定制：标题栏不做玻璃——透明无底、无边框、无阴影、无模糊。
    const brandRule = surfaceCss.match(/:root \.home-brand \{([^}]*)\}/)?.[1] ?? "";
    expect(brandRule).toContain("background: transparent");
    expect(brandRule).toContain("border: none");
    expect(brandRule).toContain("box-shadow: none");
    expect(brandRule).toContain("backdrop-filter: none");
    expect(brandRule).not.toContain("--glass-");
  });

  it("keeps the back button a round frosted-glass arrow button", () => {
    // Doraemon 定制 v1.0.8：返回圆形毛玻璃圆钮+左箭头，不要文字胶囊。
    const backRule = surfaceCss.match(/:root \.instance-page-back \{([^}]*)\}/)?.[1] ?? "";
    expect(backRule).toContain("width: 36px");
    expect(backRule).toContain("height: 36px");
    expect(backRule).toContain("border-radius: 999px");
    expect(backRule).toContain("backdrop-filter: blur(10px) saturate(1.4)");
  });

  it("dark glass ultra-transparent floors 32/26, defaults 35/30", () => {
    // Doraemon 定制 v1.0.6：深色下限 32/26，默认 35/30；v1.0.40 性能封顶 blur14 saturate160。
    expect(indexCss).toContain("max(var(--surface-alpha), 32)");
    expect(indexCss).toContain("max(var(--glass-overview-alpha), 26)");
    expect(indexCss).toContain("--surface-alpha: 35");
    expect(indexCss).toContain("--glass-overview-alpha: 30");
    expect(indexCss).toContain("--glass-filter: blur(min(var(--glass-blur), 10px)) saturate(140%)");
    expect(surfaceCss).toMatch(/data-appearance="dark"\] \.server-card,[\s\S]*?font-weight: 600/);
  });

  it("gives the instance detail page split glass blocks like home", () => {
    // Doraemon 定制：详情内层 bento/图表/字段小块用 --glass-sub-* 分块玻璃，
    // 手机关内层 backdrop 保性能，深色文字近白加粗。
    expect(surfaceCss).toMatch(/:root \.instance-bento-card,\s*:root \.instance-chart-card,[\s\S]*?background: var\(--glass-sub-bg\)/);
    expect(surfaceCss).toMatch(/:root \.instance-spec-item,\s*:root \.instance-info-item \{[\s\S]*?--glass-sub-border/);
    expect(surfaceCss).toMatch(/@media \(max-width: 768px\), \(pointer: coarse\) \{[\s\S]*?\.instance-bento-card,[\s\S]*?backdrop-filter: none/);
    expect(surfaceCss).toMatch(/data-appearance="dark"\] \.instance-panel,[\s\S]*?font-weight: 600/);
  });

  it("uses an explicit expanded state through tablet widths without :has()", () => {
    expect(homeCss).not.toContain(":has(");
    expect(homeCss).toMatch(/@media \(max-width: 1023px\)[\s\S]*\.home-dashboard\.is-controls-expanded \.home-brand/);
    expect(homeSource).toContain("onExpandedChange={setControlsExpanded}");
  });

  it("keeps both horizontal edges inside viewport safe areas", () => {
    expect(surfaceCss).toContain("env(safe-area-inset-left, 0px)");
    expect(surfaceCss).toContain("env(safe-area-inset-right, 0px)");
    expect(surfaceCss).toMatch(/padding-left:\s*max\(var\(--app-gutter\)/);
    expect(surfaceCss).toMatch(/padding-right:\s*max\(var\(--app-gutter\)/);
    expect(indexCss).toMatch(/html,\s*body\s*\{[\s\S]*overflow-x:\s*clip/);
    expect(homeCss).not.toContain("margin-inline: -14px");
    // 总览改 3×3 整宽后只剩资源条一处负边距横滑。
    expect(homeCss.match(/margin-inline: calc\(var\(--app-gutter\) \* -1\)/g)).toHaveLength(1);
  });

  it("enforces the mini card width floor before adding another fixed column", () => {
    expect(homeCss).toContain("minmax(var(--mini-card-min-width, 260px), 1fr)");
    for (const breakpoint of [1440, 1150, 860, 580]) {
      expect(homeCss).toContain(`@media (max-width: ${breakpoint}px)`);
    }
  });

  it("keeps theme settings out of floating controls and home-only routing out of controls", () => {
    // 主题设置已迁至官方 /admin/theme_managed，悬浮球不再内嵌取色器、theme-manage 入口或路由钩子。
    expect(controlsSource).not.toContain("MetricColorPicker");
    expect(controlsSource).not.toContain("theme-manage");
    expect(controlsSource).not.toContain("Palette");
    expect(controlsSource).not.toContain("useLocation");
    expect(controlsSource).not.toContain("useSearchParams");
    expect(controlsSource).not.toContain("usePublicConfig");
    expect(homeSource).not.toContain("theme-manage");
    expect(homeSource).not.toContain("ThemeManage");
  });

  it("shows the full mini tag row below the name without clipping", () => {
    // Doraemon 定制：mini 名称下标签行换行全显，不再 max-height/overflow 裁切，
    // 标签独占整行、不被价格/IP 胶囊挤压，长标签可换行。
    const chipRule = miniCss.match(/\.mini-node-chip-row \{([^}]*)\}/)?.[1] ?? "";
    expect(chipRule).toContain("flex-wrap: wrap");
    expect(chipRule).toContain("overflow: visible");
    expect(chipRule).not.toContain("max-height");
    const laneRule = miniCss.match(/\.mini-node-tag-lane \{([^}]*)\}/)?.[1] ?? "";
    expect(laneRule).toContain("flex: 1 1 100%");
    expect(laneRule).toContain("flex-wrap: wrap");
    expect(laneRule).not.toContain("max-height");
    const tagRule = miniCss.match(/\.mini-node-tag \{([^}]*)\}/)?.[1] ?? "";
    expect(tagRule).toContain("max-width: 100%");
    expect(tagRule).toContain("overflow-wrap: anywhere");
  });

  it("keeps mini cards observer-free and URL-encodes their detail route", () => {
    expect(miniSource).not.toMatch(
      /from\s+["']\.\/(?:MetricBar|LatencyBars|QualityBars|CanvasStrip)["']/,
    );
    expect(miniSource).not.toContain("<canvas");
    expect(miniSource).toContain("encodeURIComponent(node.uuid)");
  });

  // Doraemon 定制：顶部四卡下方的资源汇总条已删除，四卡保留。
  it("does not render the resource summary strip below the overview cards", () => {
    expect(nodeGridSource).not.toContain("<HomeResourceStrip");
    expect(nodeGridSource).toContain("home-overview");
  });

  it("splits overview half 9 small cards 3x3 and half world map, 8 cards 4x2 without map", () => {
    // Doraemon 定制：有地图左半 9 小卡 3 行 3 列、右半地图；隐藏地图只显示前 8 张 4×2。
    expect(homeCss).toContain(".home-overview.has-world-map { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);");
    expect(homeCss).toContain("grid-template-rows: repeat(3, minmax(0, 1fr));");
    expect(homeCss).toContain('.overview-cards-grid[data-count="4"] > .overview-card-slot:last-child > .overview-card { grid-column: span 3; }');
    expect(homeCss).toContain('.home-overview:not(.has-world-map) .overview-cards-grid[data-count="5"] { grid-template-columns: repeat(5, minmax(0, 1fr)); }');
    expect(nodeGridSource).toContain("data-count={visibleCards.length}");
    expect(homeCss).toContain('.home-overview:not(.has-world-map) .overview-cards-grid[data-count="8"] { grid-template-columns: repeat(4, minmax(0, 1fr)); }');
    expect(nodeGridSource).toContain("sortedCards.slice(0, showWorldMap ? 9 : 8)");
    expect(nodeGridSource).toContain("showWorldMap");
  });

  it("keeps overview, map and mini grid usable on narrow screens", () => {
    // Doraemon 定制：≤1100 小卡整行在上、地图整行在下；≤560 九卡 3×3 整宽、地图整宽在下。
    expect(homeCss).toContain(".home-overview.has-world-map { grid-template-columns: minmax(0, 1fr); }");
    expect(homeCss).toContain(".home-overview.has-world-map, .home-overview { display: block; overflow: visible; }");
    expect(homeCss).toContain("grid-template-columns: repeat(3, minmax(0, 1fr));");
    expect(homeCss).toContain(".world-map-card { width: 100%;");
    // v1.0.15 手机地图再加高：整宽完整不裁 + 纵向拉高 1000/510，
    // 阿拉斯加到日本等节点国家完整（桌面仍 1000/395 原比例）。
    expect(homeCss).toContain(".world-map-svg { width: 100%; max-width: none; margin-left: 0; height: auto; aspect-ratio: 1000 / 510; display: block; }");
    expect(homeCss).toContain(".world-map-svg { width: 100%; height: auto; aspect-ratio: 1000 / 395; display: block; flex: none; min-height: 0; }");
    expect(homeCss).not.toContain("aspect-ratio: 1000 / 700");
    expect(homeCss).not.toContain("height: clamp(240px, 24vw, 300px)");
    expect(homeCss).not.toContain(".world-map-svg { width: 150%;");
    // 地图自由缩放：触摸手势接管 + 缩放按钮。
    expect(homeCss).toContain(".world-map-svg { touch-action: pan-y; cursor: default; }"); // v1.0.30 未放大手机可滚过地图
    expect(homeCss).toContain(".world-map-svg.is-zoomed { touch-action: none; cursor: grab; }");
    // v1.0.17：桌面缩放按钮竖排放在左下信息块上方（南太平洋空区），
    // 信息块保持左下不挪，两者错开不重叠。
    expect(homeCss).toContain(".world-map-zoom-controls { position: absolute; left: 12px; bottom: 98px; display: flex; flex-direction: column; gap: 10px; z-index: 2; pointer-events: none; }"); // v1.0.30 追加电脑版按钮散开 gap 10，第三轮容器穿透不遮地图
    expect(homeCss).toContain(".world-map-hover-info { position: absolute; left: 12px; bottom: 12px; min-width: 216px; max-width: min(340px, calc(100% - 24px)); box-sizing: border-box; display: flex; flex-direction: column; align-items: flex-start;");
    expect(homeCss).not.toContain(".world-map-zoom-controls { position: absolute; right: 10px;");
    expect(homeCss).not.toContain(".world-map-hover-info { position: absolute; right: 12px;");
    // v1.0.16 手机缩放按钮横排贴左下南太平洋空区，不压俄罗斯/南美洲。
    expect(homeCss).toContain(".world-map-zoom-controls { left: 6px; right: auto; top: auto; bottom: 6px; flex-direction: row; gap: 4px; }");
    expect(homeCss).not.toContain(".world-map-zoom-controls { left: auto; right: 6px; top: 6px;");
    expect(homeCss).toContain(".world-map-zoom-controls button { width: 22px; height: 22px;");
    // v1.0.4：缩放三按钮毛玻璃半透明+细描边，浅深图标色分开，不再深灰实底。
    expect(homeCss).toContain("background: rgb(255 255 255 / 55%); color: #334155;");
    expect(homeCss).toContain("backdrop-filter: blur(10px) saturate(1.4)");
    expect(homeCss).toContain(':root[data-appearance="dark"] .world-map-zoom-controls button { border-color: rgb(255 255 255 / 22%); background: rgb(255 255 255 / 12%); color: #f1f5f9;');
    expect(homeCss).not.toContain(".world-map-zoom-controls button { width: 30px;");
    expect(homeCss).not.toContain("background: rgb(15 23 42 / 55%); color: #f8fafc; font-size: 16px;");
    // 手机地图不弹窗：信息在标题行右侧小块，左下角弹窗隐藏。
    expect(homeCss).toContain(".world-map-hover-info { display: none; }");
    // v1.0.30 追加：光晕/外环不抢邻国点击；手机出标题信息时隐藏统计串防跳动。
    expect(homeCss).toContain(".world-map-point .world-map-halo, .world-map-point .world-map-ring { pointer-events: none; }");
    // v1.0.30 第三轮：描边不随缩放膨胀、拖地图不选字、手机标题预留两行防跳。
    expect(homeCss).toContain(".world-map-land, .world-map-country, .world-map-country-all { vector-effect: non-scaling-stroke; }");
    expect(homeCss).toContain(".world-map-wrap { position: relative; user-select: none;");
    expect(homeCss).toContain(".world-map-card .overview-card-head { flex-wrap: wrap; gap: 2px 10px; min-height: 38px; }");
    expect(homeCss).toContain('.world-map-zoom-controls button[aria-disabled="true"] { opacity: 0.45;');
    expect(homeCss).toContain(".world-map-card.has-head-info .world-map-count { display: none; }");
    expect(homeCss).toContain(".world-map-head-info { display: inline-flex; max-width: calc(100% - 88px);"); // v1.0.17 去毛玻璃框；v1.0.30 第四轮按标题宽让位，长国名不挤三行跳动
    expect(homeCss).toContain("margin-left: auto; text-align: right; padding: 0; border: 0; background: transparent;");
    // v1.0.30 第四轮：动效开关停光晕、未知状态灰色、港澳新未点亮补层、
    // 捏合到限不缩放整页、按钮上清悬停、逐元素 mouseLeave 已去（防闪）。
    expect(homeCss).toContain(':root[data-icon-animations="false"] .world-map-halo { animation: none; opacity: 0.35; }'); // v1.0.31 第六轮停动画降透明
    expect(homeCss).toContain(".world-map-hover-info.is-unknown .world-map-hover-count { color: #64748b; }");
    expect(homeCss).not.toContain("will-change: transform, opacity; animation: world-map-pulse");
    expect(worldMapSource).toContain("fine-unlit-");
    // v1.0.38：原生 title tips（全部国家/未点亮补层/精细国家/节点点四处）。
    expect(worldMapSource.match(/<title>\{/g)).toHaveLength(4);
    expect(worldMapSource).toContain("暂无节点`");
    expect(worldMapSource).toContain("if (event.ctrlKey) { event.preventDefault(); cancelPendingToggle(); }"); // 第八轮捏合到限也取消待定筛选
    expect(worldMapSource).toContain('className="world-map-zoom-controls" onMouseEnter={() => updateHovered(null)}');
    expect(worldMapSource.match(/onMouseLeave/g)).toHaveLength(1); // 只剩 wrap 一处
    expect(worldMapSource).toContain('r={isMobileMap ? 20 : 8.5} className="world-map-hit"');
    // v1.0.30 第五轮：窄桌面按钮横排不压阿拉斯加、选中外环同色系（v1.0.48）、
    // 减少动态停过渡、双击缩放、双指都 capture、滚动刷新悬停、轮廓层 memo。
    expect(homeCss).toContain("@media (min-width: 561px) and (max-width: 860px)"); // v1.0.31 第六轮横排档扩到 860，681–860 竖排栈顶压阿拉斯加
    expect(homeCss).toContain(".world-map-point.is-selected .world-map-ring { stroke: #f59e0b;"); // v1.0.48 选中外环同色系，不再深蓝
    expect(homeCss).toContain(".world-map-point.is-selected.is-offline .world-map-ring { stroke: #ef4444;");
    expect(homeCss).toContain(".world-map-point.is-selected.is-unknown .world-map-ring { stroke: #94a3b8;");
    expect(homeCss).not.toContain(".world-map-point.is-selected .world-map-ring { stroke: #3053d6;");
    expect(homeCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(worldMapSource).toContain("onDoubleClick");
    expect(worldMapSource).toContain("for (const pointerId of pointersRef.current.keys())");
    expect(worldMapSource).toContain('window.addEventListener("scroll", onScrollOrResize');
    expect(worldMapSource).toContain("const allCountryLayer = useMemo(");
    // v1.0.31 第六轮：手机圆点/星反缩放只除 zoom.k 不压扁、双指中点平移、
    // 节点点键盘可达+焦点环、分组筛选双击不重置分组、滚轮单步封顶、
    // 悬停信息去 aria-live 防读屏刷屏、计数单复数。
    expect(worldMapSource).toContain("scale(${1 / zoom.k})");
    expect(worldMapSource).not.toContain("1 / (stretchY * zoom.k)");
    expect(worldMapSource).toContain("midX");
    expect(worldMapSource).toContain("tabIndex={0}");
    expect(worldMapSource).toContain("pendingToggleRef");
    expect(worldMapSource).toContain("Math.min(1.5, Math.max(1 / 1.5,");
    expect(worldMapSource).not.toContain('aria-live="polite"');
    expect(worldMapSource).toContain('regionCount === 1 ? "region" : "regions"');
    expect(homeCss).toContain(".world-map-point:focus-visible .world-map-ring { stroke: #f59e0b;"); // v1.0.48 焦点环同色系
    expect(homeCss).not.toContain(".world-map-point:focus-visible .world-map-ring { stroke: #3053d6;");
    // v1.0.32 第七轮：未点亮点按显示信息、待定筛选外部取消/连点替换、
    // 旧鼠标坐标不复活悬停、节点点 DOM 顺序稳定+overlay 置顶描边、
    // 键盘即时筛选不重复触发、缩放按钮上滚轮转发缩放地图。
    expect(worldMapSource).toContain("else if (!isModifiedClick(event)) { cancelPendingToggle(); updateHovered(code); }"); // 第九轮修饰键守卫
    expect(worldMapSource).toContain("baseSelected: selectedRegion, baseGroup: groupFilterKey"); // v1.0.36 传分组名，切另一分组也取消待定筛选
    expect(worldMapSource).toContain("if (!el || !svgRef.current?.contains(el))");
    expect(worldMapSource).toContain("lastMouseRef.current = null; updateHovered(focusedCodeRef.current);"); // 第八轮：鼠标离开恢复键盘焦点信息
    expect(worldMapSource).toContain("world-map-point-overlay");
    expect(worldMapSource).not.toContain("rank(a.code) - rank(b.code) || b.total - a.total");
    expect(worldMapSource).toContain("if (!event.repeat) toggleRegion(r.code, undefined, true);");
    expect(worldMapSource).toContain('controls?.addEventListener("wheel", onWheel, { passive: false });');
    expect(homeCss).toContain(".world-map-point-overlay { pointer-events: none; }");
    expect(homeCss).toContain(".world-map-point-overlay.is-focused .world-map-ring { stroke: #f59e0b;"); // v1.0.48 overlay 焦点环同色系
    expect(homeCss).not.toContain(".world-map-point-overlay.is-focused .world-map-ring { stroke: #3053d6;");
    // v1.0.32 第八轮：键盘聚焦视口外点平移进来、聚焦地区消失清幽灵
    // 焦点环、缩放/拖动取消待定筛选、窗口回焦恢复焦点信息、悬停
    // 刷新 rAF 合并、未知悬停灰光晕、缩放钮热区外扩、手机命中圈放大。
    expect(worldMapSource).toContain('event.currentTarget.matches(":focus-visible")) ensureRegionVisible(r);');
    expect(worldMapSource).toContain("if (focusedCode && !regionByCode.has(focusedCode)) {"); // v1.0.36 一并清残留悬停信息
    expect(worldMapSource).toContain("const zoomAt = (factor: number, fx = 500, fy = viewH / 2) => {\n    cancelPendingToggle();");
    expect(worldMapSource).toContain('window.addEventListener("focus", onFocus);');
    expect(worldMapSource).toContain("scheduleHoverRefresh(event.clientX, event.clientY);");
    expect(homeCss).toContain(".world-map-point.is-hovered.is-unknown .world-map-dot { filter: drop-shadow(0 0 6px rgb(148 163 184 / 95%)); }");
    expect(homeCss).toContain(".world-map-zoom-controls button::after { content: \"\"; position: absolute; inset: -6px;");
    expect(worldMapSource).toContain("r={isMobileMap ? 20 : 8.5}"); // 第九轮：半径改 JSX r 属性，CSS r Safari 不支持
    expect(homeCss).not.toContain(".world-map-hit { r: 20; }");
    expect(homeCss).not.toContain("width: 132px;");
    // v1.0.33 第九轮：近邻点最近圆心命中、修饰键点击不筛选、触摸阈值
    // 10px、切后台清理、外部改选清 stale 悬停、blur 按鼠标位置恢复、
    // 缩放钮 touch-action、放大拖动光标统一、窄列按钮横排不压阿拉斯加。
    expect(worldMapSource).toContain("nearestWorldMapRegion(regions, vb.x, vb.y, zoom, stretchY, isMobileMap ? 20 : 8.5)");
    expect(worldMapSource).toContain("event.ctrlKey || event.metaKey || event.altKey || event.shiftKey");
    expect(worldMapSource).toContain('const dragThreshold = event.pointerType === "mouse" ? 6 : 10;');
    expect(worldMapSource).toContain('document.addEventListener("visibilitychange", onVisibilityChange);');
    expect(worldMapSource).toContain("prevSelectedRegionRef");
    expect(worldMapSource).toContain("if (pos) refreshHoveredAt(pos.x, pos.y);");
    expect(homeCss).toContain("touch-action: manipulation; } /* v1.0.33 第九轮");
    expect(homeCss).toContain(".world-map-svg.is-zoomed:active .world-map-point { cursor: grabbing; }");
    // v1.0.37：未点亮地区鼠标也小手（全部国家层统一 pointer），
    // 放大拖动时仍 grab/grabbing 不闪烁。
    expect(homeCss).toContain(".world-map-country, .world-map-country-all { cursor: pointer; }");
    expect(homeCss).toContain(".world-map-svg.is-zoomed .world-map-country-all,");
    expect(homeCss).toContain(".world-map-svg.is-zoomed:active .world-map-country-all,");
    expect(homeCss).not.toContain(".world-map-country-all.is-region { cursor: pointer; }");
    expect(homeCss).toContain("@media (min-width: 1101px) and (max-width: 1320px)");
    expect(homeCss).toContain(".world-map-point.is-unknown .world-map-halo { fill: rgba(148, 163, 184, 0.3); animation: none; opacity: 0.35; }");
    // v1.0.36 第十轮：选中国家无深蓝描边、触摸点按即时筛选、
    // 聚焦地区消失清残留信息。
    expect(homeCss).not.toContain(".world-map-country-all.is-region.is-selected { stroke: #3053d6;");
    expect(worldMapSource).toContain('pointerType === "mouse"');
    expect(worldMapSource).toContain("hoveredCodeRef.current === focusedCode && !lastMouseRef.current");
    // 手机标题不截断、分组栏隐藏滚动条。
    expect(homeCss).toContain("max-width: calc(100vw - 4.5rem);");
    expect(homeCss).toContain(".home-group-tabs::-webkit-scrollbar");
    // v1.0.57：分组胶囊桌面换行完整显示、overflow visible，
    // 胶囊边框/选中阴影上下不被行容器裁切；胶囊定高不被行高拉伸。
    expect(homeCss).toContain("flex-wrap: wrap;\n  overflow: visible;");
    expect(homeCss).toContain("padding: 7px 5px;");
    expect(homeCss).toContain("height: 32px;\n  min-height: 32px;");
    // 地区栏同样 overflow visible + 胶囊定高，上下不裁。
    expect(homeCss).toContain("border-radius: 24px;\n  overflow: visible;");
    // 移动端分组单行横滑，上下内边距留阴影空间。
    expect(homeCss).toContain("padding-block: 8px;\n    border-radius: 999px;");
    // 详情页分组/标签胶囊桌面换行，不再 overflow hidden 裁掉。
    expect(surfaceCss).toContain("flex-wrap: wrap; row-gap: 4px; padding-block: 2px;");
    expect(homeCss).toContain("grid-template-columns: minmax(min(100%, var(--mini-card-min-width, 260px)), 1fr);");
  });

  it("adapts large/compact/mini/list/detail views on narrow screens", () => {
    // Doraemon 定制：手机全面适配——小卡与大卡/mini 同为 3 块 2 列+末块跨列、
    // 三网胶囊整宽均分、列表横滚不撑破、详情 bento/控件不溢出。
    expect(compactCss).toContain('.compact-node-info-strip[data-block-count="3"]');
    expect(compactCss).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    expect(nodeCardCss).toContain('.server-speed-grid[data-block-count="3"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }');
    expect(miniCss).toContain('.mini-node-flow[data-block-count="3"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }');
    // Doraemon 定制：大卡/mini 列数走 CSS 不走内联 style，内联会压过手机两列
    // 规则导致 3 块只占左约 60%；三视图信息块网格手机整宽。
    // v1.0.56：桌面三块到期块加宽防本日数值截断，手机两列规则不变。
    expect(nodeCardCss).toContain('.server-speed-grid[data-block-count="3"] { grid-template-columns: minmax(0, 0.92fr) minmax(0, 0.92fr) minmax(0, 1.16fr); }');
    expect(miniCss).toContain('.mini-node-flow[data-block-count="3"] { grid-template-columns: minmax(0, 0.92fr) minmax(0, 0.92fr) minmax(0, 1.16fr); }');
    expect(nodeCardCss).toContain(".server-speed-grid { width: 100%; }");
    expect(miniCss).toContain(".mini-node-flow { width: 100%; }");
    expect(compactCss).toContain(".compact-node-info-strip { width: 100%; }");
    // Doraemon 定制：视图单图标循环四档（大→小→迷你→列表），工具栏整齐一行。
    expect(controlsSource).toContain('const VIEW_MODE_CYCLE: NodeViewMode[] = ["large", "compact", "mini", "list"];');
    expect(surfaceCss).not.toContain(".floating-view-switch");
    // Doraemon 定制：窄屏分组/地区栏滚动条彻底隐藏。
    expect(surfaceCss).toContain(":root .home-region-chips::-webkit-scrollbar");
    // v1.0.44：三网胶囊等宽网格收进基础 .ping-task-tabs（node-card.css），
    // 手机断点不再各写 auto-fit。
    expect(nodeCardCss).toContain(
      "grid-template-columns: repeat(var(--ping-task-count, 3), minmax(0, 1fr));",
    );
    expect(nodeListCss).toContain("-webkit-overflow-scrolling: touch;");
    expect(surfaceCss).toContain(".instance-bento-uptime-value { font-size: 19px; white-space: normal; }");
    // Doraemon 定制：桌面详情数值组放不下按组折行（本日流量 TB 级合计折第二行），
    // 不再 nowrap 溢出压邻块；每组内部仍 nowrap。
    expect(surfaceCss).toContain(".instance-network-rates {\n  display: flex;\n  flex-wrap: wrap;");
    expect(surfaceCss).not.toContain(".metric-value-group,\n.instance-network-rates {");
    // Doraemon 定制：手机详情两列紧凑——数值分段上下两行、分隔符隐藏，
    // 磁盘/本日流量/总流量不再压邻块或截断。
    expect(surfaceCss).toContain(":root .instance-spec-value .metric-value-template,");
    expect(surfaceCss).toContain("display: flex; flex-wrap: wrap; white-space: normal; max-width: 100%; row-gap: 1px;");
    expect(surfaceCss).toContain(":root .instance-spec-value .instance-network-rates .metric-value-group { flex: 1 1 100%; min-width: 0; }");
    // Doraemon 定制：数值小标签桌面隐藏、手机显示。
    expect(surfaceCss).toContain(".instance-mobile-label { display: none; }");
    expect(surfaceCss).toContain(":root .instance-spec-value .instance-mobile-label {");
    // Doraemon 定制：手机详情分组/标签胶囊不隐藏，吸顶栏换行显示。
    expect(surfaceCss).not.toContain(":root .instance-page-meta .dstatus-tag-chip { display: none; }");
    expect(surfaceCss).toContain(":root .instance-page-meta .dstatus-tag-chip { display: inline-flex; }");
    expect(surfaceCss).toContain("flex-wrap: wrap; overflow: visible; white-space: normal;");
  });

  it("shows the green country block only on hover", () => {
    // Doraemon 定制：绿色国家块平时不显示，只悬停显示。
    expect(homeCss).toContain(".world-map-country.is-online { fill: transparent; stroke: transparent; }");
    expect(homeCss).toContain(".world-map-country.is-hovered.is-online { fill: rgb(34 197 94 / 80%);");
  });

  it("darkens the world map stats text in light theme only", () => {
    // Doraemon 定制：浅色右上统计字改主文字深色加粗，深色保持原三级浅灰。
    expect(homeCss).toContain(".world-map-count { color: var(--text-primary); font-size: 11px; font-weight: 700;");
    expect(homeCss).toContain(":root[data-appearance=\"dark\"] .world-map-count { color: var(--text-tertiary); font-weight: 600; }");
  });

  it("draws the detailed world map with fine border lines", () => {
    // Doraemon 定制：countries-10m 精细轮廓配国界细线；浅色折中调淡
    // （填充24%+中蓝描边65%）不动，深色 v1.0.36 以浅色为基础：
    // 半透填充 34%+中蓝描边 72%/0.45、海洋叠同位置椭圆柔光；
    // 轮廓精细度 non-scaling + evenodd/圆角连接保留。
    expect(homeCss).toContain(".world-map-land { fill: rgb(147 197 253 / 24%); stroke: rgb(59 100 200 / 65%); stroke-width: 0.38; stroke-linejoin: round; }");
    expect(homeCss).toContain(":root[data-appearance=\"dark\"] .world-map-land { fill: rgb(96 140 220 / 34%); stroke: rgb(140 180 245 / 72%); stroke-width: 0.45; }");
    expect(homeCss).toContain("radial-gradient(ellipse at 50% 40%, rgb(96 140 220 / 16%), transparent 70%), radial-gradient(ellipse at 50% 40%, #0d1d3f 0%, #050b1c 72%)");
    expect(homeCss).not.toContain(".world-map-land { fill: color-mix(in srgb, var(--accent-500) 16%, transparent); stroke: color-mix(in srgb, var(--accent-500) 65%, transparent); stroke-width: 0.55;");
    // v1.0.13：全国家悬停层换 50m 高精度轮廓+柔化描边，深色不显锯齿。
    expect(homeCss).toContain(".world-map-country-all { fill: transparent; stroke: transparent; stroke-width: 0.35;");
    expect(homeCss).toContain(':root[data-appearance="dark"] .world-map-country-all.is-hovered-unlit { fill: rgb(125 160 220 / 28%); stroke: rgb(150 185 240 / 55%); }');
    expect(homeCss).not.toContain("stroke: rgb(203 213 225 / 85%)");
  });

  it("shows counts on group capsules unified with region capsules", () => {
    // Doraemon 定制：分组胶囊加数字计数（全部也计数），角标样式与地区共用。
    expect(nodeGridSource).toContain('className="home-group-tab-count">{totalCount}');
    expect(nodeGridSource).toContain('className="home-group-tab-count">{count}');
    expect(nodeGridSource).toContain("totalCount={visibleStructures.length}");
    expect(homeCss).toContain(".home-region-chip-count,\n.home-group-tab-count {");
    expect(homeCss).toContain('.home-group-tabs button[data-active="true"] .home-group-tab-count');
    expect(surfaceCss).toContain(':root .home-group-tabs button[data-active="true"] .home-group-tab-count');
    // Doraemon 定制：国家栏首位「全部」筛选，计数跟当前分组，未选国家时选中。
    expect(nodeGridSource).toContain("totalCount={groupFilteredStructures.length}");
    expect(nodeGridSource).toContain('className="home-region-chip-code">全部</span>');
    expect(nodeGridSource).toContain("const allActive = selectedRegion === HOME_ALL_REGION;");
    // Doraemon 定制：全部/在线/离线等筛选选中态统一分组选中蓝 #3053d6。
    expect(nodeListCss).toContain('.node-toolbar-status-pill[data-active="true"] {\n  background: #3053d6;');
    expect(nodeListCss).toContain('.node-toolbar-btn[data-active="true"] {');
    expect(surfaceCss).toContain(':root .node-toolbar-status-pill[data-active="true"],');
    expect(surfaceCss).toContain(':root .node-filter-enum-chip[data-active="true"],');
  });

  it("keeps overview top-right icons round without a square frame", () => {
    // Doraemon 定制：总览卡右上图标去掉四方块，只留圆图标。
    const iconRule = homeCss.match(/\.overview-card-icon \{([^}]*)\}/)?.[1] ?? "";
    expect(iconRule).toContain("border: none");
    expect(iconRule).toContain("border-radius: 999px");
    expect(iconRule).toContain("background: transparent");
    expect(homeCss).not.toContain("border-radius: 6px;\n  background: transparent;\n  color: var(--text-secondary);");
  });

  it("puts the today traffic entry on the bandwidth card, not the cumulative card", () => {
    // Doraemon 定制：今日流量图标只移到九宫格第一行最后一列（实时带宽卡）右上角，
    // 不带字不加边框；累计流量卡不再放。
    const bandwidthCard = nodeGridSource.slice(
      nodeGridSource.indexOf("bandwidth: ("),
      nodeGridSource.indexOf("traffic: ("),
    );
    const trafficStart = nodeGridSource.indexOf("traffic: (");
    const trafficCard = nodeGridSource.slice(
      trafficStart,
      nodeGridSource.indexOf("trafficUp:", trafficStart),
    );
    expect(bandwidthCard).toContain('className="overview-card-action"');
    expect(bandwidthCard).not.toContain("<span>今日</span>");
    expect(trafficCard).not.toContain("overview-card-action");
    // Doraemon 定制：九卡右上角统一带图标、每卡各自对应，累计流量补数据库图标。
    expect(trafficCard).toContain("<TrafficIcon size={18} />");
    expect(homeCss).not.toContain(".overview-cards-grid .overview-card-icon { display: none; }");
    const actionRule = homeCss.match(/\.overview-card-action \{([^}]*)\}/)?.[1] ?? "";
    expect(actionRule).toContain("border: none");
    expect(actionRule).toContain("background: transparent");
    expect(actionRule).toContain("color: #f97316");
  });

  it("keeps floating trigger round without a square outer frame", () => {
    // Doraemon 定制：地图旁悬浮折叠按钮去掉外层四方玻璃框，只留圆形按钮。
    expect(surfaceCss).not.toContain(":root .floating-controls-inner,");
    expect(surfaceCss).toContain(".control-button {");
  });

  it("does not render zero-value overview cards before the node store is hydrated", () => {
    expect(nodeGridSource).toContain("hydrated: storeHydrated");
    expect(nodeGridSource).toContain("!themeSettings.isReady || !storeHydrated");
    expect(nodeGridSource.indexOf("!themeSettings.isReady || !storeHydrated")).toBeLessThan(
      nodeGridSource.indexOf("const homeHeader"),
    );
    const loadingBranch = nodeGridSource.slice(
      nodeGridSource.indexOf("!themeSettings.isReady || !storeHydrated"),
      nodeGridSource.indexOf("const homeHeader"),
    );
    expect(loadingBranch).not.toContain("<HomeBrand");
    expect(loadingBranch).toContain("<HomeLoadingSkeleton");
    expect(loadingBranch).not.toContain("<Spinner");
    expect(homeSource).toContain("const homeReady = themeSettings.isReady && storeHydrated");
    expect(homeSource).toContain("{homeReady && <FloatingControls");
  });

  it("keeps access checks behind the shell spinner and lets home render its skeleton", () => {
    expect(appShellSource).not.toContain("useNodeStoreStatus");
    expect(appShellSource).toContain("const isCheckingShell = isCheckingAccess");
    expect(appShellSource).toContain("isCheckingShell ?");
    expect(nodeGridSource).toContain("function HomeLoadingSkeleton");
    expect(routerSource).toContain('import { Home } from "@/pages/Home"');
    expect(routerSource).not.toMatch(/const Home\s*=\s*lazy/);
    expect(routerSource).toContain("element: <Home />");
  });

  it("loads only the active card view and keeps non-home CSS off the home route", () => {
    for (const moduleName of ["NodeCard", "CompactNodeCard", "MiniNodeCard", "NodeListView"]) {
      expect(nodeGridSource).toContain(`const ${moduleName} = lazy(`);
      expect(nodeGridSource).not.toMatch(
        new RegExp(`import \\{ ${moduleName} \\} from ["']\\./${moduleName}["']`),
      );
    }
    expect(indexCss).not.toContain('@import "./traffic-stats.css"');
    expect(todayMetricSource).toContain('import "@/styles/traffic-stats.css"');
  });

  it("keeps API and Zod code behind dynamic imports", () => {
    expect(useAuthSource).toContain('await import("@/services/api")');
    expect(wsStoreSource).toContain('await import("@/services/api")');
    expect(useAuthSource).not.toMatch(/^import (?!type).*@\/services\/api/m);
    expect(wsStoreSource).not.toMatch(/^import (?!type).*@\/services\/api/m);
    expect(queryClientSource).toContain('from "@/services/apiError"');
    expect(queryClientSource).not.toContain('from "@/services/api"');
  });
});
