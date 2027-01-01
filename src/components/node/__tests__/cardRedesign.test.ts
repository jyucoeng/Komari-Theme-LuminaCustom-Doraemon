import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizeThemeSettings, resolveOverviewValueColor } from "@/utils/themeSettings";

const cardSource = readFileSync(new URL("../NodeCard.tsx", import.meta.url), "utf8");
const gridSource = readFileSync(new URL("../NodeGrid.tsx", import.meta.url), "utf8");
const cardCss = readFileSync(
  new URL("../../../styles/node-card.css", import.meta.url),
  "utf8",
);
const ipBadgesSource = readFileSync(
  new URL("../IpStackBadges.tsx", import.meta.url),
  "utf8",
);
const connectionsLineSource = readFileSync(
  new URL("../ConnectionsLine.tsx", import.meta.url),
  "utf8",
);
const canvasStripSource = readFileSync(new URL("../CanvasStrip.tsx", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../../../styles/index.css", import.meta.url), "utf8");
const listSource = readFileSync(new URL("../NodeListView.tsx", import.meta.url), "utf8");
const pingTabsSource = readFileSync(
  new URL("../PingTaskTabs.tsx", import.meta.url),
  "utf8",
);
const miniCardSource = readFileSync(
  new URL("../MiniNodeCard.tsx", import.meta.url),
  "utf8",
);
const miniCardCss = readFileSync(
  new URL("../../../styles/mini-node-card.css", import.meta.url),
  "utf8",
);
const compactCardSource = readFileSync(
  new URL("../CompactNodeCard.tsx", import.meta.url),
  "utf8",
);
const compactCardCss = readFileSync(
  new URL("../../../styles/compact-node-card.css", import.meta.url),
  "utf8",
);
const cardModelSource = readFileSync(
  new URL("../../../hooks/useNodeCardModel.ts", import.meta.url),
  "utf8",
);
const surfaceCss = readFileSync(
  new URL("../../../styles/surface.css", import.meta.url),
  "utf8",
);
const listCss = readFileSync(
  new URL("../../../styles/node-list.css", import.meta.url),
  "utf8",
);
const homeCss = readFileSync(
  new URL("../../../styles/home.css", import.meta.url),
  "utf8",
);
const detailSource = readFileSync(
  new URL("../../instance/InstanceDetails.tsx", import.meta.url),
  "utf8",
);
const tokensCss = readFileSync(
  new URL("../../../styles/tokens.css", import.meta.url),
  "utf8",
);

describe("参考站 卡片重做", () => {
  it("状态点、配色指标、网速三列、整卡可点，保留胶囊与三网", () => {
    expect(cardSource).toContain("server-status-dot");
    // Doraemon 定制：大卡指标用现在的（CPU 负载三值/内存/硬盘/流量），
    // 只样式原样（分段方块条）；条色接「配色」变量，副信息普通文字色，
    // 速率数字用速度四档，方向箭头/出入站图标用上下行色。
    expect(cardSource).toContain('paint="var(--progress-cpu)"');
    expect(cardSource).toContain('paint="var(--progress-memory)"');
    expect(cardSource).toContain('paint="var(--progress-disk)"');
    expect(cardSource).toContain('label="硬盘"');
    expect(cardSource).toContain('label="流量"');
    expect(cardSource).not.toContain('detailColor="var(--progress-load)"');
    expect(cardSource).toContain("speedRateColor(upRate.unit)");
    expect(cardSource).toContain("speedRateColor(downRate.unit)");
    expect(cardSource).toContain('"var(--traffic-up)"');
    expect(cardSource).toContain('"var(--traffic-down)"');
    expect(cardSource).not.toContain('const green = "var(--status-success)"');
    expect(cardSource).toContain("server-speed-grid");
    expect(cardSource).toContain("<ConnectionsLine");
    expect(connectionsLineSource).toContain("server-connections-line");
    expect(cardSource).toContain('closest("a, button")');
    expect(cardSource).toContain("IpStackBadges");
    expect(cardSource).toContain("PriceBadge");
    expect(cardSource).toContain("PingTaskTabs");
    expect(cardSource).not.toContain("TrafficDotStrip");
    // 分段方块式进度条原样样式：18 段 mask 切段、8px 高、2px 圆角，
    // 指标网格间距 14px/20px、单项间距 5px。
    expect(cardCss).toMatch(/\.metric-track \{[^}]*height: var\(--metric-bar-height, 8px\)/);
    expect(cardCss).toMatch(/\.metric-track \{[^}]*border-radius: 2px/);
    expect(cardCss).toMatch(/\.server-metric-grid \{[^}]*gap: 14px 20px/);
    expect(cardCss).toMatch(/\.metric-item \{[^}]*gap: 5px/);
    expect(cardCss).toContain("calc((100% + 2px) / 18 - 2px)");
    // 拆分式毛玻璃：三列各一小块、延迟/丢包各一小块，整段不再是一整块。
    expect(cardCss).toContain(".server-speed-col,\n.server-health-block {");
    expect(cardCss).toContain("background: var(--glass-sub-bg)");
    expect(cardCss).toContain("border: 1px solid var(--glass-sub-border)");
    expect(cardCss).toContain("backdrop-filter: var(--glass-sub-filter)");
    expect(cardSource).toContain("server-health-section");
    // TCP/UDP 连接行收进延迟毛玻璃块：外层 glass 包裹，连接行在延迟区之前。
    expect(cardSource).toContain("server-health-glass");
    expect(cardSource.indexOf("server-health-glass")).toBeLessThan(
      cardSource.indexOf("<ConnectionsLine"),
    );
    expect(cardSource.indexOf("<ConnectionsLine")).toBeLessThan(
      cardSource.indexOf("<NodeHealthSection"),
    );
    expect(cardCss).toContain(".server-health-glass {");
    expect(cardCss).toContain(
      ".server-health-glass > .server-connections-line + .server-health-section",
    );
    // TCP/UDP 连接行与三网胶囊均可在主题设置显隐（默认开）。
    expect(cardSource).toContain("themeSettings.showConnections");
    expect(cardSource).toContain("{showConnections && (");
    expect(compactCardSource).toContain("{showConnections && (");
    // TCP/UDP 四视图统一：mini/列表同样受同一开关、连接行在延迟区上方，
    // 上方一条横线隔开（CSS border-top）。
    expect(miniCardSource).toContain("themeSettings.showConnections");
    expect(miniCardSource.indexOf("<ConnectionsLine")).toBeLessThan(
      miniCardSource.lastIndexOf("<MiniHealth"),
    );
    expect(listSource).toContain("themeSettings.showConnections");
    expect(listSource.indexOf("<ConnectionsLine")).toBeLessThan(
      listSource.indexOf("<ListLatency"),
    );
    // v1.0.83：全部条预画（无屏外门控、无滚动暂停），单帧 6ms/8 条、DPR 封顶。
    expect(canvasStripSource).not.toContain("IntersectionObserver");
    expect(canvasStripSource).not.toContain("lastScrollAt");
    expect(canvasStripSource).toContain("performance.now() + 6");
    expect(canvasStripSource).toContain(".slice(0, 8)");
    expect(canvasStripSource).toContain("Math.min(devicePixelRatio, 1.25)");
    expect(indexCss).toContain("--glass-sub-filter: none;");
    // v1.0.40 性能：时钟隔离小组件、屏外卡冻结订阅、ping 桶缓存、玻璃封顶。
    expect(gridSource).toContain("function OverviewClockCard");
    expect(gridSource).toContain('rootMargin: "1500px 0px"');
    expect(gridSource).toContain("live={live}");
    expect(cardCss).toMatch(/\.server-connections-line \{[^}]*border-top: 1px solid var\(--hairline\)/);
    // TCP 行上方只一条横线：大卡分区通用分隔线不得再叠一条（权重压过），
    // mini 三网胶囊上方也不重复画线。
    expect(cardCss).toContain(".card-metric-section.server-health-glass");
    expect(miniCardCss).toMatch(/\.mini-node-ping-tabs \{[^}]*border-top: none/);
    // 三网胶囊四视图单独开关：组件按 view 取对应开关，四处调用各传自己的视图。
    expect(pingTabsSource).toContain("settings.showPingTaskTabsLarge");
    expect(pingTabsSource).toContain("settings.showPingTaskTabsCompact");
    expect(pingTabsSource).toContain("settings.showPingTaskTabsMini");
    expect(pingTabsSource).toContain("settings.showPingTaskTabsList");
    expect(pingTabsSource).toContain("if (!showPingTaskTabs || series.length < 2) return null;");
    expect(cardSource).toContain('view="large"');
    expect(compactCardSource).toContain('view="compact"');
    expect(miniCardSource).toContain('view="mini"');
    // 网速/流量/到期三块单独显隐，剩余块等分铺满、全关整段消失。
    expect(cardSource).toContain("themeSettings.showSpeedBlock");
    expect(cardSource).toContain("themeSettings.showTrafficBlock");
    expect(cardSource).toContain("themeSettings.showBillingBlock");
    expect(cardSource).toContain("if (visibleCount === 0) return null;");
    expect(cardSource).not.toContain("gridTemplateColumns"); // 列数走 CSS，内联会压过手机两列规则
    // mini 卡同样拆分式毛玻璃：网速/流量/到期三块挤一挤、延迟/丢包各一块，
    // 三块接同一套显隐设置，隐藏等分铺满、全关整段消失。
    expect(miniCardSource).toContain("themeSettings.showSpeedBlock");
    expect(miniCardSource).toContain("themeSettings.showTrafficBlock");
    expect(miniCardSource).toContain("themeSettings.showBillingBlock");
    expect(miniCardSource).toContain("if (visibleCount === 0) return null;");
    expect(miniCardSource).not.toContain("remainingLabel={traffic.remainingLabel}");
    expect(miniCardCss).toContain(".mini-node-flow-group,\n.mini-node-health-item {");
    expect(miniCardCss).toContain("background: var(--glass-sub-bg)");
    expect(miniCardCss).toContain("backdrop-filter: var(--glass-sub-filter)");
    expect(surfaceCss).toContain(":root .mini-node-flow-group, :root .mini-node-health-item,");
    // mini 指标跟大卡一样：CPU/内存/硬盘/流量 + 副信息行，不再是负载单值。
    expect(miniCardSource).toContain('label="硬盘"');
    expect(miniCardSource).toContain('label="流量"');
    expect(miniCardSource).not.toContain('label="负载"');
    // mini 标签行补齐分组+在线徽章（此前漏了，手机看不到分组/在线），
    // 到期/本日标签贴图标在左、数字在右，大卡同理。
    expect(miniCardSource).toContain("subtitle={subtitle}");
    expect(miniCardSource).toContain("server-card-subtitle");
    expect(miniCardSource).toContain("server-card-uptime-badge");
    expect(miniCardSource).toContain('label="到期"');
    // 到期块第二行是本日流量合计（剩余流量与流量行重复，已换掉），三视图一致。
    expect(miniCardSource).toContain('label="本日"');
    expect(miniCardSource).toContain('title="本日流量"');
    expect(miniCardSource).not.toContain('label="剩余"');
    expect(cardSource).toContain('title="本日流量"');
    expect(cardSource).not.toContain("traffic.remainingLabel");
    // 本日合计走首页批量查询 context 分发，卡片不逐卡发请求。
    expect(cardSource).toContain("useTodayTrafficTotal(node.uuid)");
    expect(compactCardSource).toContain("useTodayTrafficTotal(node.uuid)");
    expect(miniCardSource).toContain("useTodayTrafficTotal(node.uuid)");
    expect(gridSource).toContain("TodayTrafficTotalsScope");
    expect(gridSource).toContain("useTodayTrafficStats(enabled ? uuids : [], now)");
    expect(miniCardCss).toContain(".mini-node-flow-label {");
    // v1.0.56：三块时到期块加宽（0.92/0.92/1.16），「本日 204.48 MB」
    // 长数值单位不被截断，三视图一致。
    expect(cardCss).toContain("minmax(0, 0.92fr) minmax(0, 0.92fr) minmax(0, 1.16fr)");
    expect(compactCardCss).toContain("minmax(0, 0.92fr) minmax(0, 0.92fr) minmax(0, 1.16fr)");
    expect(miniCardCss).toContain("minmax(0, 0.92fr) minmax(0, 0.92fr) minmax(0, 1.16fr)");
    expect(cardSource).toContain("server-billing-row");
    expect(cardCss).toMatch(/\.server-billing-row \{[^}]*justify-content: space-between/);
    expect(miniCardSource).toContain("formatNumber(node.load15)");
    expect(miniCardSource).toContain("detailText={traffic.detail}");
    expect(miniCardCss).toContain(".mini-metric-detail {");
    // 紧凑卡同样：指标统一大卡四项 + 信息/流量/延迟/丢包拆分毛玻璃块。
    expect(compactCardSource).toContain('label="硬盘"');
    expect(compactCardSource).toContain('label="流量"');
    expect(compactCardSource).not.toContain('label="磁盘"');
    expect(compactCardSource).not.toContain('label="负载"');
    expect(compactCardSource).toContain("compact-node-gauge-detail");
    expect(compactCardCss).toContain(".compact-node-info-tile,\n.compact-node-health-item {");
    // 小视图指标与大卡完全统一：出站/入站、到期/本日、TCP/UDP 连接行、丢包，
    // 在线徽章+价格胶囊在标签行；不再有重复流量条与「长期/免费」块。
    // 累计流量只留图标+数字，不显示出站/入站汉字，靠 title 悬停辨认。
    expect(compactCardSource).not.toContain('label="出站"');
    expect(compactCardSource).not.toContain('label="入站"');
    expect(compactCardSource).toContain('title="出站"');
    expect(compactCardSource).toContain('title="入站"');
    expect(cardSource).not.toContain('出站 {formatBytes');
    expect(cardSource).not.toContain('入站 {formatBytes');
    expect(cardSource).toContain('title="出站"');
    expect(cardSource).toContain('title="入站"');
    expect(compactCardSource).toContain('label="到期"');
    expect(compactCardSource).toContain('label="本日"');
    expect(compactCardSource).toContain('title="本日流量"');
    expect(compactCardSource).not.toContain('label="剩余"');
    expect(compactCardSource).not.toContain("traffic.remainingLabel");
    expect(connectionsLineSource).toContain("TCP 连接");
    expect(connectionsLineSource).toContain("UDP 连接");
    expect(compactCardSource).toContain('label="丢包"');
    expect(compactCardSource).not.toContain('label="丢包率"');
    expect(compactCardSource).toContain("server-card-uptime-badge");
    expect(compactCardSource).toContain("dstatus-price-chip is-free");
    expect(compactCardSource).not.toContain("CompactTrafficBar");
    expect(compactCardSource).not.toContain("CompactTrafficPulse");
    expect(compactCardCss).not.toContain(".compact-node-traffic");
    expect(compactCardCss).toContain("background: var(--glass-sub-bg)");
    expect(surfaceCss).toContain(":root .compact-node-info-tile");
    // 三块显隐弹性三视图一致：data-block-count 标列数（1 整行/2 各半/
    // 3 各三分之一，紧凑卡与大卡同为最多 3 块），只剩 1 块时块内两行并排；
    // 紧凑卡网速/流量/到期接同一套开关，全关整段消失。
    expect(cardSource).toContain("data-block-count={visibleCount}");
    expect(miniCardSource).toContain("data-block-count={visibleCount}");
    expect(compactCardSource).toContain("data-block-count={infoTileCount}");
    expect(compactCardSource).toContain("themeSettings.showSpeedBlock");
    expect(compactCardSource).toContain("themeSettings.showTrafficBlock");
    expect(compactCardSource).toContain("themeSettings.showBillingBlock");
    expect(compactCardSource).toContain("if (infoTileCount === 0) return null;");
    expect(cardCss).toContain('.server-speed-grid[data-block-count="1"] .server-speed-col');
    expect(miniCardCss).toContain('.mini-node-flow[data-block-count="1"] .mini-node-flow-group');
    expect(compactCardCss).toContain('.compact-node-info-strip[data-block-count="1"] .compact-node-info-content');
    // 列表离线行明显但不突兀：淡红底 + 四周整圈 1px 半透明红边框，名称全红加粗；
    // 节点名前状态小圆点，在线绿、离线红。
    expect(listCss).toContain("color-mix(in srgb, var(--status-offline) 10%, var(--surface-a))");
    expect(listCss).toContain("box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--card-status-offline-border) 90%, transparent)");
    expect(listCss).toContain(".node-list-status-dot.is-online");
    expect(listCss).toContain(".node-list-status-dot.is-offline");
    // 离线卡边框红色不带绿：hover 规则权重更高会染绿，离线规则必须
    // 用 :root 前缀并覆盖 hover（含深色），三视图一致。
    expect(cardCss).toContain(":root .server-card.is-offline:hover");
    expect(cardCss).toContain(":root .compact-node-card.is-offline:hover");
    expect(cardCss).toContain(":root .mini-node-card.is-offline:hover");
    expect(cardCss).toContain(':root[data-appearance="dark"] .server-card.is-offline:hover');
    // 状态边框柔和化：在线淡鼠尾草绿、离线同等柔和砖红（浅/深两套
    // tokens），hover 略加深；旧高饱和绿/红边框不得残留。
    expect(tokensCss).toContain("--card-status-online-border: rgba(107, 143, 113, 0.55)");
    expect(tokensCss).toContain("--card-status-online-border-hover: rgba(88, 128, 98, 0.75)");
    expect(tokensCss).toContain("--card-status-offline-border: rgba(197, 64, 54, 0.78)");
    expect(tokensCss).toContain("--card-status-offline-border-hover: rgba(178, 48, 40, 0.92)");
    expect(tokensCss).toContain("--card-status-online-border: rgba(146, 190, 160, 0.6)");
    expect(tokensCss).toContain("--card-status-offline-border: rgba(248, 113, 113, 0.85)");
    expect(cardCss).toContain("border-color: var(--card-status-online-border)");
    expect(cardCss).toContain("border-color: var(--card-status-online-border-hover)");
    expect(cardCss).toContain("border-color: var(--card-status-offline-border)");
    expect(cardCss).toContain("border-color: var(--card-status-offline-border-hover)");
    expect(cardCss).toContain(":root .server-card:not(.is-offline):hover");
    expect(cardCss).toContain(":root .compact-node-card:not(.is-offline):hover");
    expect(cardCss).toContain(":root .mini-node-card:not(.is-offline):hover");
    expect(cardCss).not.toContain("rgba(22, 163, 74");
    expect(cardCss).not.toContain("rgba(220, 38, 38");
    // 离线卡蒙版上方只清晰露出名称、分组胶囊、标签胶囊（三视图）：
    // 大卡分组胶囊+底部标签行（测量行除外），小视图/mini 分组胶囊+标签轨道。
    expect(cardCss).toContain(".server-card.is-offline .server-card-title-row");
    expect(cardCss).toContain(".server-card.is-offline .server-card-subtitle,");
    expect(cardCss).toContain(
      ".server-card.is-offline .dstatus-tags-row",
    );
    expect(cardCss).toContain(".compact-node-card.is-offline .compact-node-header");
    expect(cardCss).toContain(".compact-node-card.is-offline .compact-node-subtitle");
    expect(cardCss).toContain(".compact-node-card.is-offline .compact-node-tag-lane");
    expect(cardCss).toContain(".mini-node-card.is-offline .mini-node-header");
    expect(cardCss).toContain(".mini-node-card.is-offline .server-card-subtitle");
    expect(cardCss).toContain(".mini-node-card.is-offline .mini-node-tag-lane");
    // 不再整行抬升：胶囊整行不得出现在离线抬升规则里，在线天数、IPv4/IPv6、
    // 价格/免费胶囊留在蒙版下淡化；只改离线卡，在线卡不动。
    expect(cardCss).not.toContain(".is-offline .server-card-subtitle-row");
    expect(cardCss).not.toContain(".is-offline .compact-node-chip-row");
    expect(cardCss).not.toContain(".is-offline .mini-node-chip-row");
    expect(cardCss).not.toContain(".is-offline .server-card-uptime-badge");
    expect(cardCss).not.toContain(".is-offline .ip-stack-badge");
    expect(cardCss).not.toContain(".is-offline .dstatus-price-chip");
    expect(cardCss).not.toContain(".is-offline .mini-node-price-tag");
    // 离线卡胶囊行只剩分组+标签：在线天数、IPv4/IPv6、价格/免费离线时
    // 直接不渲染、不占位（不是淡化），分组+标签自动顶到行首；三视图一致，
    // 在线卡渲染条件不变。
    expect(cardSource).toContain("{(!isOffline || subtitle) && (");
    expect(cardSource).toContain("{!isOffline && <IpStackBadges");
    expect(cardSource).toContain("{!isOffline && renewalPrice && <PriceBadge");
    expect(compactCardSource).toContain("{!isOffline && onlineBadge && (");
    expect(compactCardSource).toContain("{!isOffline && <IpStackBadges");
    expect(compactCardSource).toContain("{!isOffline && renewalPrice && (");
    expect(compactCardSource).toContain("isOffline={isOffline}");
    expect(miniCardSource).toContain(
      '{!isOffline && <span className="server-card-uptime-badge">',
    );
    expect(miniCardSource).toContain("{!isOffline && <IpStackBadges");
    expect(miniCardSource).toContain("{!isOffline && renewalPrice && (");
    expect(miniCardSource).toContain("isOffline={isOffline}");
    // IPv4 被墙：三视图胶囊都传 ipv4Blocked，徽标组件渲染红胶囊
    // 「IPv4 被墙」+悬停说明，列表 IP 栈列同步标注。
    for (const src of [cardSource, compactCardSource, miniCardSource]) {
      expect(src).toContain("ipv4Blocked={ipv4Blocked}");
    }
    expect(ipBadgesSource).toContain("is-ipv4-blocked");
    expect(ipBadgesSource).toContain("IPv4 被墙");
    expect(ipBadgesSource).toContain("IPv4 三网 100% 丢包，IPv6 正常");
    expect(listSource).toContain("IPv4 被墙 / IPv6");
    // 出站/入站前面是上下箭头带横线图标。
    expect(cardSource).toContain("<ArrowUpFromLine size={12}");
    expect(cardSource).toContain("<ArrowDownToLine size={12}");
  });

  it("价格/免费 参考站 浅灰胶囊跟在在线徽章后，底部只留标签", () => {
    // 在线徽章之后渲染 PriceBadge，页脚不再接收价格。
    expect(cardSource.indexOf("server-card-uptime-badge")).toBeLessThan(
      cardSource.indexOf("<PriceBadge"),
    );
    // 胶囊顺序三视图统一：在线天数最前，然后分组、IPv4/IPv6、价格/免费。
    for (const src of [cardSource, compactCardSource, miniCardSource]) {
      const online = src.indexOf("server-card-uptime-badge");
      const group = Math.max(
        src.indexOf('className="server-card-subtitle"'),
        src.indexOf('className="compact-node-subtitle"'),
      );
      const ip = src.indexOf("<IpStackBadges");
      expect(online).toBeGreaterThan(-1);
      expect(online).toBeLessThan(group);
      expect(group).toBeLessThan(ip);
    }
    expect(cardSource).toContain("<NodeCardFooter footerTags={footerTags} />");
    expect(cardSource).not.toContain("FooterPriceChip");
    expect(cardCss).toContain("background: #e8eaed");
    expect(cardCss).toContain("color: #4b5563");
    expect(cardCss).not.toContain("#bbf7d0");
    // 深色深灰底只在 data-appearance=dark 时生效，浅色不黑底。
    expect(cardCss).toContain('html[data-appearance="dark"] .dstatus-price-chip');
    expect(cardCss).not.toContain("custom-light");
    // 价格区分度：免费绿色胶囊（is-free），收费保持灰色，浅/深两套。
    expect(cardSource).toContain('"dstatus-price-chip is-free"');
    expect(cardCss).toContain(".dstatus-price-chip.is-free {");
    expect(cardCss).toContain("background: #d9f2e3");
    expect(cardCss).toContain('html[data-appearance="dark"] .dstatus-price-chip.is-free');
    expect(cardCss).toContain("background: #14532d");
  });

  it("标签天青色适配浅色/深色", () => {
    // 浅色：近白淡天青底天青字描边；深色覆盖：淡天青半透明底亮天青字。
    expect(tokensCss).toContain("--tag-bg: #ecfeff");
    expect(tokensCss).toContain("--tag-fg: #0e7490");
    expect(tokensCss).toContain("--tag-border: rgba(8, 145, 178, 0.45)");
    expect(tokensCss).toContain(':root[data-appearance="dark"] [data-tag="violet"]');
    expect(tokensCss).toContain("--tag-bg: rgba(34, 211, 238, 0.14)");
    expect(tokensCss).toContain("--tag-fg: #67e8f9");
    expect(tokensCss).toContain("--tag-border: rgba(103, 232, 249, 0.45)");
  });

  it("IPv4/IPv6 标签用 参考站 详情页样式，不再 V4/V6", () => {
    expect(ipBadgesSource).toContain(">IPv4</span>");
    expect(ipBadgesSource).toContain(">IPv6</span>");
    expect(ipBadgesSource).not.toContain(">V4</span>");
    expect(ipBadgesSource).not.toContain(">V6</span>");
    expect(cardCss).toContain("color: #10a37f");
    expect(cardCss).toContain("background: rgba(16, 163, 127, 0.08)");
    expect(cardCss).toContain("border: 1px solid rgba(16, 163, 127, 0.28)");
    expect(cardCss).toContain("border-radius: 6px");
  });

  it("首页卡片不显示系统型号行，详情页保留内核/架构", () => {
    expect(cardSource).not.toContain("server-card-sysinfo");
    expect(compactCardSource).not.toContain("compact-node-sysinfo");
    expect(cardModelSource).not.toContain("meta.kernel_version");
    expect(detailSource).toContain("meta.kernel_version");
    expect(detailSource).toContain("meta.arch");
  });

  it("详情页系统块显示价格行，口径与卡片一致且受打码开关控制", () => {
    // Doraemon 定制：价格行复用卡片 formatRenewalPrice（金额+周期/免费），
    // 脱敏走 maskPrice + maskOn（主题设置「价格/IP 打码」与页面开关同步）。
    expect(detailSource).toContain("formatRenewalPrice(meta)");
    expect(detailSource).toContain("maskPrice(formatRenewalPrice(meta), maskOn)");
    expect(detailSource).toContain('<InfoRow label="价格" value={priceLabel} />');
    expect(detailSource).toContain("detailShowPrice");
  });

  it("总览卡默认保持现状，留空兜底，可显隐/排序/改标题颜色", () => {
    const base = normalizeThemeSettings(null);
    expect(base.overviewCards.time).toEqual({
      show: true, title: "当前时间", order: 1,
    });
    expect(base.overviewCards.online.order).toBe(2);
    expect(base.overviewCards.bandwidth.order).toBe(3);
    expect(base.overviewCards.traffic.order).toBe(4);
    // 9 小卡默认：累计/上传/下载/临期节点/免费节点/付费节点补齐后两行（无总连接卡）。
    expect(base.overviewCards.trafficUp.order).toBe(5);
    expect(base.overviewCards.trafficDown.order).toBe(6);
    expect(base.overviewCards.expiring).toEqual({
      show: true, title: "临期节点", order: 7,
    });
    expect(base.overviewCards.freeNodes).toEqual({
      show: true, title: "免费节点", order: 8,
    });
    expect(base.overviewCards.paidNodes).toEqual({
      show: true, title: "付费节点", order: 9,
    });
    expect(gridSource).not.toContain("总连接");
    expect(gridSource).toContain("占总数");
    // 9 卡都可自定义（显隐/顺序/标题/颜色），只有在线卡带进度条，其余 8 张没有。
    expect(Object.keys(base.overviewCards)).toHaveLength(20);
    expect(gridSource.match(/className="overview-bar"/g)).toHaveLength(1);
    expect(gridSource.match(/className="overview-blocks"/g)).toHaveLength(1);
    expect(gridSource).toContain("setInterval");
    expect(gridSource).toContain("星期");
    expect(base.overviewCards.bandwidth.title).toBe("实时带宽");
    const custom = normalizeThemeSettings({
      overviewBandwidthColor: "F97316",
      overviewBandwidthOrder: 0,
      overviewPaidNodesShow: true,
      overviewTrafficShow: false,
      overviewOnlineTitle: "  ",
      overviewPaidNodesColor: "bad",
    } as never);
    expect(custom.overviewValueColor).toBe(""); // 旧带宽橙不迁移成九卡共用色，其余卡不乱改
    expect(custom.overviewCards.bandwidth.order).toBe(1);
    expect(custom.overviewCards.traffic.show).toBe(false);
    expect(custom.overviewCards.online.title).toBe("在线节点");
    expect(custom.overviewCards.paidNodes.title).toBe("付费节点");
    expect(custom.overviewCards.paidNodes.show).toBe(true);
    // 默认只有实时带宽（第一行第三个）图标橙色、数字随速率变色，其余无内联色。
    expect(gridSource).toContain('style={{ color: overviewValueColor || "#f97316" }}');
    expect(gridSource).toContain("overviewValueColor || speedRateColor(rate.unit)");
    expect(gridSource).toContain("overviewCards[key].show");
    expect(gridSource).toContain("overviewCards[a].order - overviewCards[b].order");
  });

  it("深色总览数值自动提亮，浅色保持保存色", () => {
    // 已保存的浅色深字切深色后强制近白，不再看不清。
    expect(resolveOverviewValueColor("#111827", "dark")).toBe("#f8fafc");
    expect(resolveOverviewValueColor("#111827", "light")).toBe("#111827");
    // 本来够亮的带宽橙深色下原样保留，不一律变白。
    expect(resolveOverviewValueColor("#f97316", "dark")).toBe("#f97316");
    // 中等暗色向近白提亮且保留色相（深红变浅红，不是原色）。
    const brightened = resolveOverviewValueColor("#dc2626", "dark");
    expect(brightened).not.toBe("#dc2626");
    expect(parseInt(brightened.slice(1, 3), 16)).toBeGreaterThan(0xdc);
    // 留空不覆盖，继续走主题文字色/速率色。
    expect(resolveOverviewValueColor("", "dark")).toBe("");
    expect(gridSource).toContain("resolveOverviewValueColor(");
  });
});

describe("总览卡 参考站 加粗", () => {
  it("大数值 900 粗黑加大、汉字标签/副行放大、图标右上", () => {
    expect(homeCss).toContain("font-size: 36px");
    expect(homeCss).toMatch(/\.overview-card-value \{[^}]*font-weight: 900/);
    // 电脑版九宫格汉字描述放大：标签 14px、副行 13px，数值不变。
    expect(homeCss).toMatch(/\.overview-card-label \{[^}]*font-size: 14px/);
    expect(homeCss).toMatch(/\.overview-card-sub \{[^}]*font-size: 13px/);
    expect(homeCss).toContain(
      ".home-overview.has-world-map .overview-cards-grid .overview-card-label { font-size: 14px; }",
    );
    expect(homeCss).toContain(
      ".home-overview.has-world-map .overview-cards-grid .overview-card-sub { font-size: 13px; }",
    );
    // 手机标签收回 11px 不溢出；免费/付费只写数字，藏「/ 总数」单位。
    expect(homeCss).toContain(
      ".home-overview.has-world-map .overview-cards-grid .overview-card-label,\n  .overview-cards-grid .overview-card-label { font-size: 11px; }",
    );
    // Doraemon 定制：免费/付费数字加单位「台」，电脑手机都显示，不再 /总数。
    expect(gridSource).not.toContain("`/ ${overview.totalNodes}`");
    expect(homeCss).not.toContain('[data-metric="freeNodes"] .overview-card-unit');
    expect(homeCss).toContain(".overview-card-icon {");
    expect(gridSource).toContain("overview-card-icon");
    // Doraemon 定制：九卡右上角图标走指标映射表，每卡各自对应。
    expect(gridSource).toContain("OVERVIEW_CARD_ICONS");
    // Doraemon 定制：实时带宽卡右上今日流量纯图标，不带字不加框。
    expect(gridSource).toContain("<TrafficBarsIcon size={18} />");
    // Doraemon 定制：第二行累计/上传/下载去掉第三行小字描述。
    expect(gridSource).not.toContain("全部节点累计");
    expect(gridSource).not.toContain("占累计");
    expect(gridSource).toContain('simpleCard("trafficUp", upValue, upUnit)');
    expect(gridSource).toContain('simpleCard("trafficDown", downValue, downUnit)');
    // hover 发光保留总览卡与详情块；只去掉节点卡整块照亮。
    expect(surfaceCss).toContain(":root .overview-card:hover");
    expect(surfaceCss).toContain(":root .instance-bento-card:hover");
    expect(surfaceCss).toContain("0 0 24px rgba(255, 255, 255, 0.45)");
    expect(surfaceCss).not.toContain(":root .server-card:hover");
    expect(surfaceCss).not.toContain(":root .compact-node-card:hover");
    expect(surfaceCss).not.toContain(":root .mini-node-card:hover");
    expect(surfaceCss).not.toContain("brightness(1.14)");
    expect(cardCss).not.toContain("0 0 24px rgba(255, 255, 255, 0.4)");
  });
});

describe("Doraemon 定制：流量口径小标签四视图一致", () => {
  it("大/小/mini 卡「流量」旁传口径英文原始值标签+中文全称 title，列表同理", () => {
    // 模型层一次性算出口径英文原始值标签，四视图共用同一字段。
    expect(cardModelSource).toContain(
      "typeShortLabel: trafficTypeShortLabel(meta.traffic_limit_type)",
    );
    expect(cardSource).toContain("labelNote={traffic.typeShortLabel || undefined}");
    expect(cardSource).toContain(
      "labelNoteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}",
    );
    expect(compactCardSource).toContain(
      "labelNote={traffic.typeShortLabel || undefined}",
    );
    expect(compactCardSource).toContain(
      "labelNoteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}",
    );
    expect(miniCardSource).toContain(
      "labelNote={traffic.typeShortLabel || undefined}",
    );
    expect(miniCardSource).toContain(
      "labelNoteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}",
    );
    // 列表：流量主列配额下方小字 + 流量使用% 列百分比后小字。
    expect(listSource).toContain("node-list-traffic-quota-wrap");
    expect(listSource).toContain("note={traffic.typeShortLabel || undefined}");
    expect(listSource).toContain(
      "noteTitle={traffic.typeShortLabel ? traffic.typeLabel : undefined}",
    );
    // 弱化小字共用样式，不换行不挤百分比。
    expect(cardCss).toContain(".metric-label-note {");
    expect(listCss).toContain(".node-list-traffic-quota-wrap {");
  });
});
