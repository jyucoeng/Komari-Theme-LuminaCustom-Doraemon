import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Doraemon 定制 v1.0.75：首页分阶段上屏 1概览九卡 → 2节点卡第一屏 → 3世界地图 → 4其余节点卡。
const gridSource = readFileSync(new URL("../NodeGrid.tsx", import.meta.url), "utf8");
const homeCss = readFileSync(new URL("../../../styles/home.css", import.meta.url), "utf8");

describe("首页分阶段渲染", () => {
  it("双 rAF 分步推进且只跑一次", () => {
    expect(gridSource).toContain("useHomeRenderStage");
    expect(gridSource).toContain("requestAnimationFrame(() => {");
    expect(gridSource).toContain("startedRef");
    expect(gridSource).toContain("setStage(2)");
    expect(gridSource).toContain("setStage(3)");
  });
  it("地图阶段3才挂载、此前等高占位", () => {
    expect(gridSource).toContain("renderStage >= 3");
    expect(gridSource).toContain("home-stage-map-placeholder");
    expect(homeCss).toContain(".home-stage-map-placeholder-head");
  });
  it("节点区阶段2才渲染、此前占位", () => {
    expect(gridSource).toContain("renderStage < 2");
    expect(gridSource).toContain("home-stage-nodes-placeholder");
    expect(homeCss).toContain(".home-stage-nodes-placeholder");
  });
});

describe("节点卡首屏优先", () => {
  it("阶段2只挂首屏卡、阶段4补齐其余", () => {
    expect(gridSource).toContain("firstScreenCardCount");
    expect(gridSource).toContain("cards?.slice(0, firstScreenCardCount)");
    expect(gridSource).toContain("renderStage >= 4 ? cards");
    expect(gridSource).toContain("home-stage-card-placeholder");
    expect(gridSource).toContain("setStage(4)");
  });
});
