// Doraemon 定制：审计逐项修（v3.7.0）回归锁——深色遮罩、玻璃分级、
// 标签名实对齐、选中态、圆角梯度、公开残留。
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

describe("审计逐项修 v3.7.0", () => {
  it("深色背景暗遮罩 + 工具栏玻璃统一", () => {
    const css = read("src/styles/surface.css");
    expect(css).toContain(':root[data-appearance="dark"] body::after');
    expect(css).toContain("rgba(0, 0, 0, 0.48)");
    expect(css).toContain("color-mix(in srgb, white 7%, var(--glass-bg))");
  });
  it("玻璃性能分级 + 浅色总览下限", () => {
    expect(read("src/styles/index.css")).toContain("max(var(--glass-overview-alpha), 26)");
    expect(read("src/styles/index.css")).toContain("blur(min(var(--glass-blur), 8px))");
    expect(read("src/styles/surface.css")).toContain(".server-speed-col");
  });
  it("天青色组名实对齐，默认标签天青", () => {
    const tokens = read("src/styles/tokens.css");
    expect(tokens).toContain('[data-tag="cyan"]');
    expect(read("src/utils/format.ts")).toContain('return "cyan"');
  });
  it("选中态加强 + 分组条可见细滚动条不露半截", () => {
    const css = read("src/styles/surface.css");
    expect(css).toContain("background: #3053d6");
    expect(css).toContain("scrollbar-width: thin");
    expect(css).not.toContain(".home-group-tabs::-webkit-scrollbar { display: none; }");
    const home = read("src/styles/home.css");
    // Doraemon 定制：分组/地区选中色深浅统一截图蓝（v3.11.36），
    // 不再有深色单独一套亮蓝渐变。
    expect(home).toContain("分组/地区选中色深浅统一");
    expect(home).toContain("background: #3053d6");
    expect(home).not.toContain("深色分组/地区选中态加强");
    expect(home).toContain("grid-column: 1 / -2");
    expect(home).toContain("scroll-snap-type: x mandatory");
  });
  it("公开残留清理", () => {
    expect(existsSync(new URL("../../../.github/release-notes", import.meta.url))).toBe(false);
    // 新仓库只保留作者 jyucoeng，README 不再列其他作者
    expect(read("README.md")).toContain("由 jyucoeng 定制维护");
    expect(read("README.md")).not.toContain("bbingz");
  });
});
