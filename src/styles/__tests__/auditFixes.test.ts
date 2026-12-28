import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Doraemon 定制 v1.0.1：浅/深色审计 13 项回归断言——关键规则不得被后续改动冲掉。
const auditCss = readFileSync(new URL("../audit-fixes.css", import.meta.url), "utf8");
const homeCss = readFileSync(new URL("../home.css", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const todaySource = readFileSync(
  new URL("../../components/today/TodayMetricPage.tsx", import.meta.url),
  "utf8",
);
const sidebarSource = readFileSync(
  new URL("../../components/instance/InstanceSidebar.tsx", import.meta.url),
  "utf8",
);

describe("v1.0.1 审计修", () => {
  it("审计样式最后导入，浅色极通透下限 30/25", () => {
    expect(indexCss.indexOf("audit-fixes.css")).toBeGreaterThan(indexCss.indexOf("node-list.css"));
    expect(indexCss).toContain("max(var(--surface-alpha), 30)");
    expect(indexCss).toContain("max(var(--glass-overview-alpha), 25)");
  });

  it("离线边框加粗+蒙版内描边、国旗描边、深色地图提亮", () => {
    expect(auditCss).toContain("border-width: 1.5px");
    expect(auditCss).toContain("inset 0 0 0 1.5px var(--card-status-offline-border)");
    expect(auditCss).toContain('img[src*="/assets/flags/"]');
    // v1.0.36：深色地图以浅色为基础优化（半透填充 34%+中蓝描边
    // 72%/0.45，audit 与 home.css 同值），浅色不动；轮廓精细度保留。
    expect(auditCss).toContain("fill: rgb(96 140 220 / 34%)");
    expect(auditCss).toContain("stroke: rgb(140 180 245 / 72%)");
    expect(auditCss).toContain("stroke-width: 0.45");
    expect(auditCss).toContain("vector-effect: non-scaling-stroke");
    expect(auditCss).toContain("fill-rule: evenodd");
    expect(auditCss).not.toContain("rgb(82 118 202 / 76%)");
    expect(homeCss).toContain(':root[data-appearance="dark"] .world-map-land { fill: rgb(96 140 220 / 34%); stroke: rgb(140 180 245 / 72%); stroke-width: 0.45; }');
    // 浅色地图不动。
    expect(homeCss).toContain(".world-map-land { fill: rgb(147 197 253 / 24%); stroke: rgb(59 100 200 / 65%); stroke-width: 0.38;");
    expect(homeCss).toContain("shape-rendering: geometricPrecision");
  });

  it("mini 不截断、胶囊行只保一行不预留空白、三网选中毛玻璃、柱子降饱和", () => {
    expect(auditCss).toContain(".mini-metric-detail");
    expect(auditCss).toContain("min-height: 22px");
    expect(auditCss).not.toContain("min-height: 50px");
    // v1.0.2：三网选中改毛玻璃盖层，不再深蓝实底；其他筛选深蓝仍在。
    const activeAt = auditCss.indexOf(":root .ping-task-tab.is-active {");
    const activeBlock = auditCss.slice(activeAt, auditCss.indexOf("}", activeAt));
    // v1.0.44：选中胶囊去掉 backdrop-filter（渐变底近不透明，省合成层）。
    expect(activeBlock).not.toContain("backdrop-filter:");
    expect(activeBlock).not.toContain("#3053d6"); // 选中不用任何蓝色
    expect(activeBlock).not.toContain("#7aa2ff");
    expect(auditCss).toContain('data-appearance="dark"] .ping-task-tab.is-active');
    // v1.0.5：整颗毛玻璃块 + 毛玻璃圆点 + 加粗，无蓝描边无蓝点。
    expect(activeBlock).toContain("linear-gradient");
    expect(activeBlock).toContain("border-color: rgba(24, 24, 27, 0.42)");
    expect(auditCss).toContain(".ping-task-tab.is-active .ping-task-tab-label::before");
    expect(auditCss).toContain("radial-gradient(circle at 32% 28%");
    expect(auditCss).toContain("filter: saturate(0.72)");
  });

  it("总览/列表/详情/胶囊对比与底部留白", () => {
    expect(auditCss).toContain(".overview-card-label");
    expect(auditCss).toContain(".node-list-head-filter-btn");
    expect(auditCss).toContain("flex-basis: 232px");
    expect(auditCss).toContain("color: #0b6e4f");
    expect(auditCss).toContain("padding-bottom: 96px");
    expect(sidebarSource).toContain("title={node.name}");
  });

  it("流量汇总副行用上下行总量而非峰值速率", () => {
    expect(todaySource).toContain("config.formatPrimary(totals.primaryUp)");
    expect(todaySource).toContain("config.formatPrimary(totals.primaryDown)");
    expect(todaySource).not.toContain("formatRate(totals.peakUp?.up.peak");
  });
});

// Doraemon 定制 v1.0.1 第二轮审计回归断言。
const toolbarSource = readFileSync(
  new URL("../../components/node/NodeDataToolbar.tsx", import.meta.url),
  "utf8",
);
const sortSource = readFileSync(
  new URL("../../components/node/HomeSortControl.tsx", import.meta.url),
  "utf8",
);
const routerSource = readFileSync(new URL("../../router.tsx", import.meta.url), "utf8");
const tokensCss = readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../../../komari-theme.json", import.meta.url), "utf8");

describe("v1.0.1 第二轮审计修", () => {
  it("数据动效旧新时序错开不叠影", () => {
    // v1.0.2：零重叠时序 + 0.95em 完全滚出裁剪框，残留淡影再修。
    expect(auditCss).toContain("35%, 100% { opacity: 0; transform: translateY(-0.95em); }");
    expect(auditCss).toContain("0%, 45% { opacity: 0; transform: translateY(0.95em); }");
    expect(auditCss).toContain("animation-duration: 300ms");
  });

  it("字段数口径动态统一、字段面板限高滚动", () => {
    expect(toolbarSource).toContain("${ALL_NODE_FIELD_IDS.length} 个字段");
    expect(toolbarSource).not.toContain("64 个字段");
    expect(sortSource).toContain("${HOME_SORT_FIELDS.length}项");
    expect(auditCss).toContain(".node-toolbar-drawer.is-columns");
    expect(auditCss).toContain("max-height: min(68vh, 640px)");
    expect(manifest).not.toContain("64 个采集字段");
    expect(manifest).toContain("65 个字段");
  });

  it("筛选单位靠拢、占位提亮、排序当前项深蓝、搜索清空醒目", () => {
    expect(auditCss).toContain(".node-filter-value-input");
    expect(auditCss).toContain("width: 112px");
    expect(auditCss).toContain(".node-toolbar-input::placeholder");
    expect(auditCss).toContain('.home-sort-item[data-active="true"]');
    expect(auditCss).toContain(".node-toolbar-search-clear");
  });

  it("tooltip 上飘不压下一张卡、TOP3 名称换行、404 底板、深色画布非纯黑", () => {
    expect(auditCss).toContain(".server-health-chart-wrap .ping-bucket-tooltip");
    expect(auditCss).toContain(".compact-node-health-bars .ping-bucket-tooltip");
    expect(auditCss).toContain(".mini-health-bars-wrap .ping-bucket-tooltip");
    expect(auditCss).toContain("bottom: calc(100% + 6px)");
    expect(auditCss).not.toContain("top: calc(100% + 6px)");
    expect(auditCss).toContain(".overview-card-tooltip-name");
    expect(auditCss).toContain("overflow-wrap: anywhere");
    expect(auditCss).toContain(".not-found-page");
    expect(tokensCss).toContain("--bg-0: #15161a");
    expect(tokensCss).not.toContain("--bg-0: #000000");
  });

  it("/bandwidth 接通流量页、访客搜索占位不提 IP", () => {
    expect(routerSource).toContain('path: "bandwidth"');
    expect(routerSource).toContain('to="/traffic"');
    expect(toolbarSource).toContain("loggedIn ?");
    expect(toolbarSource).toContain("搜索节点名称、系统、标签...");
  });
});

// Doraemon 定制 v1.0.1 第三轮审计回归断言。
const gridSource = readFileSync(
  new URL("../../components/node/NodeGrid.tsx", import.meta.url),
  "utf8",
);
const mapSource = readFileSync(
  new URL("../../components/node/WorldMapCard.tsx", import.meta.url),
  "utf8",
);
const loadChartSource = readFileSync(
  new URL("../../components/instance/LoadChart.tsx", import.meta.url),
  "utf8",
);
const pingChartSource = readFileSync(
  new URL("../../components/instance/PingChart.tsx", import.meta.url),
  "utf8",
);

describe("v1.0.1 第三轮审计修", () => {
  it("清空全部含分组地区、计数分母为总数", () => {
    expect(gridSource).toContain("clearAllFilters");
    expect(gridSource).toContain("setSelectedGroup(HOME_ALL_GROUP)");
    expect(gridSource).toContain("setSelectedRegion(HOME_ALL_REGION)");
    expect(gridSource).toContain("totalCount={visibleStructures.length}");
    expect(toolbarSource).toContain("onClearAll ?? clearFilter");
  });

  it("地图点国家联动地区筛选、拖动 CTM 跟手", () => {
    expect(mapSource).toContain("toggleRegion");
    expect(mapSource).toContain('selectedRegion === code ? "__all__" : code');
    expect(mapSource).toContain("getScreenCTM");
    // v1.0.36：选中国家不要深蓝描边；v1.0.48 节点点标记也去深蓝（外环同色系、圆点白描边）。
    expect(auditCss).not.toContain(".world-map-country.is-selected");
    expect(homeCss).not.toContain(".world-map-country-all.is-region.is-selected {");
    expect(auditCss).toContain(":root .world-map-point.is-selected .world-map-dot");
    expect(auditCss).not.toMatch(/world-map-point\.is-selected \.world-map-dot \{[^}]*#3053d6/);
  });

  it("详情图表悬停不联动（无 cursor.sync）", () => {
    expect(loadChartSource).not.toContain('sync: { key: "load-sync"');
    expect(pingChartSource).not.toContain('sync: { key: "ping-sync"');
  });

  it("空状态按钮加大、回到顶部、访客按钮完整可见", () => {
    expect(auditCss).toContain(".home-empty-clear-btn");
    expect(auditCss).toContain(".back-to-top-btn");
    expect(gridSource).toContain("BackToTopButton");
    expect(auditCss).toContain(":root .visitor-handle");
    expect(auditCss).toContain("left: 8px");
  });
});

// Doraemon 定制：国旗前移 + 手机模式回归断言。
const nodeCardSource = readFileSync(
  new URL("../../components/node/NodeCard.tsx", import.meta.url),
  "utf8",
);
const miniCardSource = readFileSync(
  new URL("../../components/node/MiniNodeCard.tsx", import.meta.url),
  "utf8",
);
const compactCardSource = readFileSync(
  new URL("../../components/node/CompactNodeCard.tsx", import.meta.url),
  "utf8",
);

describe("国旗前移与手机模式", () => {
  it("大/小/mini 状态点→国旗→名称，右上角无国旗", () => {
    const flagAt = nodeCardSource.indexOf("<Flag region={node.region} size={20} />");
    const titleAt = nodeCardSource.indexOf('className="server-card-title-link"');
    expect(flagAt).toBeGreaterThan(0);
    expect(flagAt).toBeLessThan(titleAt);
    expect(nodeCardSource.match(/<Flag /g)).toHaveLength(1);
    expect(compactCardSource.indexOf("<Flag")).toBeLessThan(
      compactCardSource.indexOf('className="compact-node-title"'),
    );
    expect(miniCardSource).toContain('className="server-status-dot"');
    expect(miniCardSource.indexOf("<Flag")).toBeLessThan(
      miniCardSource.indexOf('className="mini-node-title"'),
    );
  });

  it("手机回到顶部避浮条、缩放按钮触摸目标、工具栏按钮高", () => {
    expect(auditCss).toContain("bottom: calc(84px");
    expect(auditCss).toContain("width: 22px"); // v1.0.16 手机缩放小圆钮左下南太平洋横排不压陆地
    expect(auditCss).toContain("min-height: 36px");
  });
});

describe("手机深查", () => {
  it("触摸目标/安全区/地图点按不被 capture 吞", () => {
    expect(auditCss).toContain("env(safe-area-inset-bottom");
    expect(auditCss).toContain(".overview-card-action");
    expect(mapSource).toContain("hasPointerCapture");
    expect(toolbarSource).not.toContain("{!isMobile && (");
  });
});

describe("v1.0.69 ∞ 字号再放大", () => {
  it("unlimited-symbol 放大约 4 号且不撑高行高", () => {
    const at = auditCss.indexOf(".unlimited-symbol {");
    expect(at).toBeGreaterThan(0);
    const block = auditCss.slice(at, auditCss.indexOf("}", at));
    expect(block).toContain("font-size: 1.32em");
    expect(block).toContain("line-height: 1");
  });
});

describe("v1.0.70 / 与 ∞ 间距", () => {
  it("after-slash 补左间距，单独 ∞ 不加", () => {
    const at = auditCss.indexOf(".unlimited-symbol--after-slash {");
    expect(at).toBeGreaterThan(0);
    const block = auditCss.slice(at, auditCss.indexOf("}", at));
    expect(block).toContain("margin-left: 0.18em");
    const symbolSource = readFileSync(
      new URL("../../components/node/UnlimitedSymbol.tsx", import.meta.url),
      "utf8",
    );
    expect(symbolSource).toContain('trimEnd().endsWith("/")');
  });
});

describe("v1.0.71 概览在线节点深绿+副数字放大", () => {
  it("副数字 0.6em；颜色走设置 overviewOnlineValueColor 绑 online 卡不写死位置", () => {
    const at = auditCss.lastIndexOf('.overview-card[data-metric="online"] .overview-card-unit {');
    const block = auditCss.slice(at, auditCss.indexOf("}", at));
    expect(block).toContain("font-size: 0.6em");
    const gridSource = readFileSync(
      new URL("../../components/node/NodeGrid.tsx", import.meta.url),
      "utf8",
    );
    expect(gridSource).toContain("overviewOnlineValueColor");
    expect(gridSource).toContain('data-metric="online"');
  });

  it("v1.0.72 仅主数字深绿：「/ 总数」无内联色、保持原副色", () => {
    const gridSource = readFileSync(
      new URL("../../components/node/NodeGrid.tsx", import.meta.url),
      "utf8",
    );
    // 副数字 span 不带 style，颜色由 .overview-card-unit 的 --text-secondary 决定。
    expect(gridSource).toContain(
      '<span className="overview-card-unit">/ {overview.totalNodes}</span>',
    );
    expect(gridSource).not.toContain("overviewOnlineValueColor} 78%");
    // 主数字仍走设置色。
    expect(gridSource).toContain(
      '<p className="overview-card-value" style={{ color: overviewOnlineValueColor }}>',
    );
  });
});

describe("v1.0.67 OS 图标与国旗同高", () => {
  it("大卡国旗20/OS20、小15/15、mini14/14、列表国旗14/OS14", () => {
    const listSource = readFileSync(
      new URL("../../components/node/NodeListView.tsx", import.meta.url),
      "utf8",
    );
    expect(nodeCardSource).toContain("<Flag region={node.region} size={20} />");
    expect(nodeCardSource).toContain("<OsLogo value={node.os} size={20} />");
    expect(compactCardSource).toContain("<Flag region={node.region} size={15} />");
    expect(compactCardSource).toContain("<OsLogo value={node.os} size={15} />");
    expect(miniCardSource).toContain("<Flag region={node.region} size={14} />");
    expect(miniCardSource).toContain("<OsLogo value={node.os} size={14} />");
    expect(listSource).toContain("<Flag region={node.region} size={14} />");
    expect(listSource).toContain("<OsLogo value={node.os} size={14} />");
  });
});

describe("v1.0.68 三网胶囊加高+字号放大", () => {
  it("大卡字号上限12px/系数2.6cqw，小mini上限10.5px/系数2.5cqw/下限7px", () => {
    expect(auditCss).toContain("font-size: clamp(8px, 2.6cqw, 12px)");
    expect(auditCss).toContain("font-size: clamp(7px, 2.5cqw, 10.5px)");
    // mini 窄卡横向省宽：small 档 padding-inline 收一档、单位间距 2px。
    expect(auditCss).toContain("padding-inline: clamp(1.5px, 1cqw, 5px)");
  });

  it("大卡上下 padding 4/6px、small 档 3/5px，列表 dense 行高不变", () => {
    const nodeCardCss = readFileSync(new URL("../node-card.css", import.meta.url), "utf8");
    const listCss = readFileSync(new URL("../node-list.css", import.meta.url), "utf8");
    expect(nodeCardCss).toContain("padding: 4px 6px 6px");
    expect(nodeCardCss).toContain("padding: 3px 5px 5px");
    expect(listCss).toContain(":root .node-list-latency .ping-task-tab");
    expect(listCss).toContain("padding: 1px 4px 3px");
  });
});
