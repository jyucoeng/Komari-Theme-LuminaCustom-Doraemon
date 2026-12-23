import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Flag } from "@/components/ui/Flag";

// Doraemon 定制 v1.0.2：无国旗不留空占位，名称自适应顶上。
describe("Flag 无国旗自适应", () => {
  it.each([undefined, null, "", "  ", "others", "totally-unknown-place"])(
    "地区 %s 时不渲染任何占位",
    (region) => {
      expect(renderToStaticMarkup(createElement(Flag, { region }))).toBe("");
    },
  );

  it("有国旗时正常渲染旗帜图", () => {
    const html = renderToStaticMarkup(createElement(Flag, { region: "JP", size: 20 }));
    expect(html).toContain("/assets/flags/JP.svg");
    expect(html).toContain("width:28px");
  });
});
