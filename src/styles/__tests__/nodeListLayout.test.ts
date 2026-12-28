import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getNodeFieldDefinition } from "@/utils/nodeFields";

const listCss = readFileSync(new URL("../node-list.css", import.meta.url), "utf8");
const surfaceCss = readFileSync(new URL("../surface.css", import.meta.url), "utf8");
const nodeCardCss = readFileSync(new URL("../node-card.css", import.meta.url), "utf8");
const miniCss = readFileSync(new URL("../mini-node-card.css", import.meta.url), "utf8");
const listView = readFileSync(
  new URL("../../components/node/NodeListView.tsx", import.meta.url),
  "utf8",
);
const pingTabs = readFileSync(
  new URL("../../components/node/PingTaskTabs.tsx", import.meta.url),
  "utf8",
);

describe("list node name blends into the row", () => {
  it("keeps the first column transparent instead of a separate opaque box", () => {
    const first = listCss.match(/\.node-list-row > :first-child \{[^}]*\}/)?.[0] ?? "";
    expect(first).toMatch(/background:\s*transparent/);
    expect(first).not.toMatch(/position:\s*sticky/);
    expect(listCss).not.toMatch(/\.node-list-head > :first-child \{[^}]*background:\s*var\(--surface-elev\)/);
  });
});

describe("list network column stays one row tall", () => {
  it("lays ping tasks in a single non-wrapping row with a gauge-height chart", () => {
    const tabs = listCss.match(/\.node-list-latency \.ping-task-tabs \{[^}]*\}/)?.[0] ?? "";
    const tab = listCss.match(/\.node-list-latency \.ping-task-tab \{[^}]*\}/)?.[0] ?? "";
    const chart = listCss.match(/\.node-list-latency \.health-bar-row \{[^}]*\}/)?.[0] ?? "";

    // v1.0.44：等宽网格在基础 .ping-task-tabs（node-card.css），一行不换行。
    expect(tabs).toMatch(/width:\s*100%/);
    const baseTabs = nodeCardCss.match(/^\.ping-task-tabs \{[^}]*\}/m)?.[0] ?? "";
    expect(baseTabs).toMatch(/display:\s*grid/);
    expect(baseTabs).toMatch(/grid-template-columns:\s*repeat\(var\(--ping-task-count/);
    expect(baseTabs).toMatch(/container-type:\s*inline-size/);
    expect(pingTabs).toContain("--ping-task-count");
    expect(tab).not.toMatch(/width:\s*100%/);
    expect(tab).toMatch(/min-height:\s*0/);
    expect(chart).toMatch(/height:\s*8px/);
    expect(listCss).not.toMatch(/\.node-list-latency\s*\{[^}]*max-width:\s*132px/);
    expect(listView).toContain("dense");
    expect(listView).toContain("height={LIST_PING_BAR_HEIGHT}");
    expect(listView).toMatch(/LIST_PING_BAR_HEIGHT = 8/);
  });

  it("shows a loss block under the latency bars in the network column", () => {
    // Doraemon 定制：列表网络列延迟/丢包各一行，丢包柱与延迟柱同高、跟随选中任务。
    expect(listView).toContain('import { QualityBars } from "./QualityBars";');
    expect(listView).toContain('label="丢包"');
    expect(listView).toContain("<QualityBars");
    expect(listCss).toContain(".node-list-ping-row");
    expect(listCss).toContain(".node-list-ping-value");
  });

  it("keeps latency and loss rows isomorphic so both bar strips align", () => {
    // Doraemon 定制：两行同构（标签定宽、柱子等宽、数值等宽占位右对齐），
    // 延迟行右侧补当前 ms；否则 canvas 宽度不同、封顶柱宽居中错位。
    expect(listView).toContain("node-list-ping-value node-list-ping-latency");
    expect(listView).toContain("node-list-ping-value node-list-ping-loss");
    const value = listCss.match(/\.node-list-ping-value \{[^}]*\}/)?.[0] ?? "";
    expect(value).toMatch(/flex:\s*0 0 46px/);
    expect(value).toMatch(/text-align:\s*right/);
    const bars = listCss.match(/\.node-list-ping-row \.health-bar-row \{[^}]*\}/)?.[0] ?? "";
    expect(bars).toMatch(/flex:\s*1 1 0/);
    // 两行柱子都弹性填满列宽，条长随显隐列伸缩且始终等长。
    expect(listView.match(/fillWidth/g)?.length).toBe(2);
  });

  it("gives the network column enough width for three horizontal labels", () => {
    const network = getNodeFieldDefinition("network");
    expect(network.minWidth).toBeGreaterThanOrEqual(220);
    expect(listCss).toContain(`minmax(${network.minWidth}px, ${network.fr}fr)`);
  });

  it("shows the card ping tooltip on list latency and loss bars via portal", () => {
    // Doraemon 定制：列表两行柱子 hover 出与卡片同一个 PingBucketTooltip；
    // portal 到 body + fixed 锚点，不被列表容器裁切，顶部不够翻到下方。
    expect(listView).toContain("PingBucketTooltip");
    expect(listView).toContain("createPortal");
    expect(listView).toContain('kind="latency"');
    expect(listView).toContain('kind="loss"');
    expect(listView.match(/onHoverIndex=\{handleHover\}/g)?.length).toBe(2);
    const anchor =
      listCss.match(/\.node-list-ping-tooltip-anchor \{[^}]*\}/)?.[0] ?? "";
    expect(anchor).toMatch(/position:\s*fixed/);
    expect(anchor).toMatch(/pointer-events:\s*none/);
    expect(listCss).toContain(
      ".node-list-ping-tooltip-anchor.is-below .ping-bucket-tooltip",
    );
    const barsWrap = listCss.match(/\.node-list-ping-bars \{[^}]*\}/)?.[0] ?? "";
    expect(barsWrap).toMatch(/flex:\s*1 1 0/);
  });

  it("keeps loss percent out of the dense tab width budget", () => {
    expect(pingTabs).toContain("dense?: boolean");
    // v1.0.59：非 dense（大卡/小视图/mini）始终显示丢包，含 0.00%；
    // dense 列表仍不渲染丢包列。
    expect(pingTabs).toMatch(/\{!dense && \(/);
    expect(pingTabs).toContain('lossValid ? formatNumber(loss) : "--"');
    expect(pingTabs).not.toMatch(/!dense && hasLoss/);
    expect(pingTabs).toContain('data-loss={lossState}');
    expect(listCss).toContain('.node-list-latency .ping-task-tab[data-loss="high"]');
  });
});

describe("price and tag chips share one 22px height", () => {
  it("fixes every chip height at 22px with no vertical padding", () => {
    // Doraemon 定制：价格胶囊此前 min-height 22 + 上下 padding，比固定
    // 22px 的标签胶囊高；mini 价格更是 20px。全部写死 22px 同高。
    const unified = surfaceCss.match(/:root \.dstatus-tag-chip,[\s\S]*?\n\}/)?.[0] ?? "";
    expect(unified).toContain(":root .mini-node-price-tag");
    expect(unified).toMatch(/height:\s*22px/);
    expect(unified).toMatch(/padding:\s*0 0\.58rem/);
    const price = surfaceCss.match(/:root \.server-card-subtitle,[\s\S]*?\n\}/)?.[0] ?? "";
    expect(price).toMatch(/height:\s*22px/);
    expect(price).toMatch(/padding-top:\s*0/);
    const listChips =
      listCss.match(/\.node-list-chips \.dstatus-tag-chip,[\s\S]*?\n\}/)?.[0] ?? "";
    expect(listChips).toMatch(/height:\s*22px/);
    expect(listChips).toMatch(/padding:\s*0 6px/);
    expect(listCss).not.toContain("padding: 2px 6px");
    const miniPrice = miniCss.match(/\.mini-node-price-tag \{[^}]*\}/)?.[0] ?? "";
    expect(miniPrice).toMatch(/height:\s*22px/);
    const basePrice = nodeCardCss.match(/\.dstatus-price-chip \{[^}]*\}/)?.[0] ?? "";
    expect(basePrice).toMatch(/height:\s*22px/);
    expect(basePrice).toMatch(/padding:\s*0 0\.58rem/);
  });

  it("renders the list group column as the card-style grey pill", () => {
    // Doraemon 定制：分组列灰胶囊与大卡分组副标题同款变量、同高 22px。
    const badge = listCss.match(/\.node-list-group-badge \{[^}]*\}/)?.[0] ?? "";
    expect(badge).toContain("background: var(--tag-gray-bg)");
    expect(badge).toContain("color: var(--tag-gray-fg)");
    expect(badge).toMatch(/height:\s*22px/);
    expect(listView).toContain('className="node-list-group-badge"');
  });

  it("renders the list price column with card chips and no chip under the name", () => {
    // Doraemon 定制：价格列免费绿胶囊/付费灰胶囊（同卡片 22px、币种图标）；
    // 节点名下只留标签，不再重复价格胶囊。
    expect(listView).toContain('case "price":');
    expect(listView).toContain('"dstatus-price-chip is-free"');
    expect(listView).toContain("<PriceChipIcon price={renewalPrice} />");
    expect(listView).not.toContain("CircleDollarSign");
    const nodeCell = listView.slice(
      listView.indexOf('case "node":'),
      listView.indexOf('case "os":'),
    );
    expect(nodeCell).not.toContain("dstatus-price-chip");
    expect(nodeCell).toContain("dstatus-tag-chip");
    // 兜底网格模板含价格列宽度（动态模板按字段定义生成，弹性伸缩）。
    const price = getNodeFieldDefinition("price");
    expect(listCss).toContain(`minmax(${price.minWidth}px, ${price.fr}fr)`);
  });
});
