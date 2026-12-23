import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const compactCardSource = readFileSync(
  new URL("../CompactNodeCard.tsx", import.meta.url),
  "utf8",
);
const compactCss = readFileSync(
  new URL("../../../styles/compact-node-card.css", import.meta.url),
  "utf8",
);
const surfaceCss = readFileSync(
  new URL("../../../styles/surface.css", import.meta.url),
  "utf8",
);
const trafficCss = readFileSync(
  new URL("../../../styles/traffic-stats.css", import.meta.url),
  "utf8",
);
const todayMetricSource = readFileSync(
  new URL("../../today/TodayMetricPage.tsx", import.meta.url),
  "utf8",
);
const sortControlSource = readFileSync(
  new URL("../HomeSortControl.tsx", import.meta.url),
  "utf8",
);

describe("a11y and mobile experience contracts", () => {
  it("CompactNodeCard health bars use semantic buttons with roving tabindex instead of aria-hidden spans", () => {
    expect(compactCardSource).not.toContain('className="compact-node-health-bar"\n            style={style}\n            data-selected={selectedIndex === index ? "true" : "false"}\n            aria-hidden="true"');
    expect(compactCardSource).toContain('type="button"');
    expect(compactCardSource).toContain('className="compact-node-health-bar"');
    expect(compactCardSource).toContain("tabIndex={index === focusedIndex ? 0 : -1}");
    expect(compactCardSource).toContain('aria-label={tooltip}');
    expect(compactCss).toContain("appearance: none;");
    expect(compactCss).toContain(".compact-node-health-bar:focus-visible");
  });

  it("FloatingControls uses a proportionate 40px touch target on mobile viewports", () => {
    expect(surfaceCss).toMatch(/@media \(pointer: coarse\), \(max-width: 768px\)/);
    expect(surfaceCss).toContain("width: 40px;");
    expect(surfaceCss).toContain("height: 40px;");
    expect(surfaceCss).toContain("min-width: 40px;");
    expect(surfaceCss).toContain("flex-basis: 40px;");
    expect(surfaceCss).not.toContain(".floating-controls-actions .control-button::before");
  });

  it("traffic-stats increases 26px/10.5px buttons to 28px/11.5px and improves 9px font sizes", () => {
    expect(trafficCss).toContain("height: 28px;");
    expect(trafficCss).not.toContain("height: 26px;");
    expect(trafficCss).toContain("font-size: 11.5px;");
    expect(trafficCss).toContain("font-size: 10.5px;");
    expect(trafficCss).not.toMatch(/\.traffic-node-card-peaks \.traffic-peak-value small \{\s*font-size:\s*9px;/);
  });

  it("traffic page keeps readable contrast in light and dark (thick panel, table backdrop, stronger small text)", () => {
    // 面板底下限：浅色 88%、深色 92%，不再 62% 透底压背景图。
    expect(trafficCss).toContain("calc(max(var(--surface-alpha), 88) * 1%)");
    expect(trafficCss).toContain("calc(max(var(--surface-alpha), 92) * 1%)");
    // 表格与小节标题补面板底（此前整表无底）。
    expect(trafficCss).toMatch(/\.traffic-page \.traffic-table-wrap \{[^}]*background: var\(--traffic-panel-bg\);/);
    expect(trafficCss).toMatch(/\.traffic-page \.traffic-section-head \{[^}]*background: var\(--traffic-panel-bg\);/);
    // 旧皮肤类名在本页补齐定义。
    expect(trafficCss).toContain(".traffic-page .assets-eyebrow {");
    expect(trafficCss).toContain(".traffic-page .assets-node-link {");
    expect(trafficCss).toContain(".traffic-page .cost-summary-action {");
    // 小字提色且空行不再叠 opacity 变淡。
    expect(trafficCss).toContain("--traffic-muted: #52525b;");
    expect(trafficCss).toContain("--traffic-muted: #cbd5e1;");
    expect(trafficCss).toMatch(/tr\[data-empty="true"\] td \{[^}]*opacity: 1;/);
  });

  it("traffic node table headers are sortable", () => {
    for (const key of ['"node"', '"primary"', '"upPeak"', '"downPeak"']) {
      expect(todayMetricSource).toContain(`sortKey=${key}`);
    }
    expect(todayMetricSource).toContain("aria-sort={active");
    expect(todayMetricSource).toContain('useState<TrafficSortKey>("primary")');
    expect(trafficCss).toContain(".traffic-page .traffic-sort-button.is-active {");
  });

  it("traffic node detail flags are enlarged and shared by desktop table and mobile cards", () => {
    // 国旗 12→22，与详情页 size=22 统一；桌面表格与手机卡共用同一常量
    // （带宽/连接页同组件一致）。
    expect(todayMetricSource).toContain("const TODAY_NODE_FLAG_SIZE = 22;");
    expect(todayMetricSource.match(/size=\{TODAY_NODE_FLAG_SIZE\}/g)).toHaveLength(2);
    expect(todayMetricSource).not.toContain("size={12}");
    // 与节点名垂直居中，名称弹性截断不被挤压。
    expect(trafficCss).toMatch(/\.traffic-page \.assets-node-link \{[^}]*align-items: center;/);
    expect(trafficCss).toMatch(
      /\.traffic-page \.assets-node-link > span:last-child \{[^}]*min-width: 0;[^}]*text-overflow: ellipsis;/,
    );
  });

  it("HomeSortControl implements a complete ARIA menu and keyboard navigation model", () => {
    expect(sortControlSource).toContain('aria-haspopup="menu"');
    expect(sortControlSource).toContain('role="menu"');
    expect(sortControlSource).toContain('role="menuitemradio"');
    expect(sortControlSource).toContain("aria-checked={active}");
    expect(sortControlSource).toContain('"ArrowDown"');
    expect(sortControlSource).toContain('"ArrowUp"');
    expect(sortControlSource).toContain('"Home"');
    expect(sortControlSource).toContain('"End"');
    expect(sortControlSource).toContain('"Escape"');
    expect(surfaceCss).toContain(".home-sort-item:focus-visible");
  });
});
