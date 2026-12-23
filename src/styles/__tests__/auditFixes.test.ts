import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Doraemon 定制 v1.0.1：浅/深色审计 13 项回归断言——关键规则不得被后续改动冲掉。
const auditCss = readFileSync(new URL("../audit-fixes.css", import.meta.url), "utf8");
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
  it("审计样式最后导入，浅色底板下限 82/72", () => {
    expect(indexCss.indexOf("audit-fixes.css")).toBeGreaterThan(indexCss.indexOf("node-list.css"));
    expect(indexCss).toContain("max(var(--surface-alpha), 82)");
    expect(indexCss).toContain("max(var(--glass-overview-alpha), 72)");
  });

  it("离线边框加粗+蒙版内描边、国旗描边、深色地图提亮", () => {
    expect(auditCss).toContain("border-width: 1.5px");
    expect(auditCss).toContain("inset 0 0 0 1.5px var(--card-status-offline-border)");
    expect(auditCss).toContain('img[src*="/assets/flags/"]');
    expect(auditCss).toContain("rgb(71 105 190 / 62%)");
  });

  it("mini 不截断、胶囊行预留两行、三网选中深蓝、柱子降饱和", () => {
    expect(auditCss).toContain(".mini-metric-detail");
    expect(auditCss).toContain("min-height: 50px");
    expect(auditCss).toContain(".ping-task-tab.is-active");
    expect(auditCss).toContain("background: #3053d6");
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
