import { describe, expect, it } from "vitest";
import { normalizeThemeSettings } from "@/utils/themeSettings";

describe("normalizeThemeSettings", () => {
  it("keeps mini and falls unknown saved view modes back to compact", () => {
    const settings = normalizeThemeSettings({
      desktopNodeViewMode: "retired-view",
      mobileNodeViewMode: "retired-view",
    } as never);

    expect(settings.desktopNodeViewMode).toBe("compact");
    expect(settings.mobileNodeViewMode).toBe("compact");
    expect(normalizeThemeSettings({ desktopNodeViewMode: "mini" }).desktopNodeViewMode).toBe(
      "mini",
    );
    expect(normalizeThemeSettings({ mobileNodeViewMode: "mini" }).mobileNodeViewMode).toBe("mini");
    expect(normalizeThemeSettings({ mobileNodeViewMode: "list" }).mobileNodeViewMode).toBe(
      "list",
    );
  });

  it("defaults detail chart/network units and falls back on unknown values", () => {
    const base = normalizeThemeSettings({});
    expect(base.detailChartUnit).toBe("bytes");
    expect(base.detailNetworkUnit).toBe("mbs");

    expect(normalizeThemeSettings({ detailChartUnit: "percent" }).detailChartUnit).toBe("percent");
    expect(normalizeThemeSettings({ detailChartUnit: "nope" } as never).detailChartUnit).toBe(
      "bytes",
    );
    expect(normalizeThemeSettings({ detailNetworkUnit: "mbps" }).detailNetworkUnit).toBe("mbps");
    // 旧版 "auto" 与未知值归一化到 MB/s（字节族自适应）。
    expect(normalizeThemeSettings({ detailNetworkUnit: "auto" } as never).detailNetworkUnit).toBe(
      "mbs",
    );
    expect(normalizeThemeSettings({ detailNetworkUnit: "nope" } as never).detailNetworkUnit).toBe(
      "mbs",
    );
  });

  it("defaults home sort to disabled with weight ascending and falls back to a field's natural direction", () => {
    const base = normalizeThemeSettings({});
    // 默认关闭(与参考站点一致),需站长显式开启。
    expect(base.enableHomeSort).toBe(false);
    expect(normalizeThemeSettings({ enableHomeSort: true }).enableHomeSort).toBe(true);
    expect(base.homeSortField).toBe("default");
    expect(base.homeSortDirection).toBe("asc");

    // 指定字段但缺省方向 → 回落该字段自然方向(网速为降序)。
    expect(normalizeThemeSettings({ homeSortField: "speed" } as never).homeSortDirection).toBe("desc");
    // 非法字段回落 default。
    expect(normalizeThemeSettings({ homeSortField: "nope" } as never).homeSortField).toBe("default");
    // Doraemon 定制：离线位置默认原位置，置顶/置底可配，非法回落原位置。
    expect(base.offlineNodePosition).toBe("original");
    expect(normalizeThemeSettings({ offlineNodePosition: "top" }).offlineNodePosition).toBe("top");
    expect(normalizeThemeSettings({ offlineNodePosition: "bottom" }).offlineNodePosition).toBe(
      "bottom",
    );
    expect(normalizeThemeSettings({ offlineNodePosition: "nope" } as never).offlineNodePosition).toBe(
      "original",
    );
  });

  it("defaults connections display to on unless explicitly disabled", () => {
    // 默认开启(与参考站点一致);仅显式 false 才关闭。
    expect(normalizeThemeSettings({}).showConnections).toBe(true);
    expect(normalizeThemeSettings({ showConnections: false }).showConnections).toBe(false);
    expect(normalizeThemeSettings({ showConnections: true }).showConnections).toBe(true);
    // Doraemon 定制：三网胶囊四视图单独开关，默认大卡/小视图/mini 开、列表关。
    const tabs = (s: Record<string, unknown>) => {
      const r = normalizeThemeSettings(s);
      return [
        r.showPingTaskTabsLarge,
        r.showPingTaskTabsCompact,
        r.showPingTaskTabsMini,
        r.showPingTaskTabsList,
      ];
    };
    expect(tabs({})).toEqual([true, true, true, false]);
    expect(tabs({ showPingTaskTabsList: true })).toEqual([true, true, true, true]);
    expect(tabs({ showPingTaskTabsLarge: false })).toEqual([false, true, true, false]);
    expect(tabs({ showPingTaskTabsCompact: false, showPingTaskTabsMini: false })).toEqual([
      true,
      false,
      false,
      false,
    ]);
    // 旧总开关迁移：旧关 + 四开关仍是默认（后端填入）= 四视图全关。
    expect(tabs({ showPingTaskTabs: false })).toEqual([false, false, false, false]);
    expect(
      tabs({
        showPingTaskTabs: false,
        showPingTaskTabsLarge: true,
        showPingTaskTabsCompact: true,
        showPingTaskTabsMini: true,
        showPingTaskTabsList: false,
      }),
    ).toEqual([false, false, false, false]);
    // 任一新开关偏离默认后以新开关为准；旧开不影响新默认（列表仍关）。
    expect(tabs({ showPingTaskTabs: false, showPingTaskTabsList: true })).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(tabs({ showPingTaskTabs: true })).toEqual([true, true, true, false]);
    // Doraemon 定制：四视图合一设置项，填要显示的视图；留空全不显示，中文名也认。
    expect(tabs({ showPingTaskTabsViews: "large,compact,mini" })).toEqual([true, true, true, false]);
    expect(tabs({ showPingTaskTabsViews: "large,compact,mini,list" })).toEqual([true, true, true, true]);
    expect(tabs({ showPingTaskTabsViews: "list" })).toEqual([false, false, false, true]);
    expect(tabs({ showPingTaskTabsViews: "" })).toEqual([false, false, false, false]);
    expect(tabs({ showPingTaskTabsViews: "大卡、小视图" })).toEqual([true, true, false, false]);
    // 迁移：新项是后端填入的默认值、旧四开关改过时以旧四开关为准，不丢设置。
    expect(
      tabs({ showPingTaskTabsViews: "large,compact,mini", showPingTaskTabsList: true }),
    ).toEqual([true, true, true, true]);
    expect(
      tabs({ showPingTaskTabsViews: "large,compact,mini", showPingTaskTabsLarge: false }),
    ).toEqual([false, true, true, false]);
    // 新项改过（非默认）时以新项为准，旧开关不再干扰。
    expect(tabs({ showPingTaskTabsViews: "mini", showPingTaskTabsList: true })).toEqual([
      false,
      false,
      true,
      false,
    ]);
    // Doraemon 定制：网速/流量/到期三块默认开、各自显式 false 才隐藏。
    expect(normalizeThemeSettings({}).showSpeedBlock).toBe(true);
    expect(normalizeThemeSettings({ showSpeedBlock: false }).showSpeedBlock).toBe(false);
    expect(normalizeThemeSettings({}).showTrafficBlock).toBe(true);
    expect(normalizeThemeSettings({ showTrafficBlock: false }).showTrafficBlock).toBe(false);
    expect(normalizeThemeSettings({}).showBillingBlock).toBe(true);
    expect(normalizeThemeSettings({ showBillingBlock: false }).showBillingBlock).toBe(false);
    // Doraemon 定制：详情页各块开关默认开、显式 false 才隐藏（含 IP）。
    const detailKeys = ["detailShowStatus","detailShowHardware","detailShowSystem","detailShowGpu","detailShowRealtimeNetwork","detailShowTodayTraffic","detailShowTotalTraffic","detailShowConnections","detailShowLoad","detailShowLoadChart","detailShowIp","detailShowPrice"] as const;
    for (const key of detailKeys) {
      expect(normalizeThemeSettings({})[key]).toBe(true);
      expect(normalizeThemeSettings({ [key]: false })[key]).toBe(false);
    }
  });

  it("merges interface/data motion into one switch with legacy migration", () => {
    const defaults = normalizeThemeSettings({});
    expect(defaults.enableAnimations).toBe(true);
    expect(defaults.enableIconAnimations).toBe(true);
    expect(defaults.enableDataAnimations).toBe(true);

    const off = normalizeThemeSettings({ enableAnimations: false });
    expect(off.enableIconAnimations).toBe(false);
    expect(off.enableDataAnimations).toBe(false);

    // 旧双开关任一关 = 动效关；新项是后端填入的默认值（开）时以旧值为准。
    expect(normalizeThemeSettings({ enableIconAnimations: false }).enableAnimations).toBe(false);
    expect(normalizeThemeSettings({ enableDataAnimations: false }).enableAnimations).toBe(false);
    expect(
      normalizeThemeSettings({ enableAnimations: true, enableIconAnimations: false })
        .enableAnimations,
    ).toBe(false);
    // 新版明确保存后旧键不再下发，新项直接生效。
    expect(normalizeThemeSettings({ enableAnimations: true }).enableAnimations).toBe(true);
    // 旧字符串/数字不误伤。
    expect(
      normalizeThemeSettings({ enableIconAnimations: "false", enableDataAnimations: 0 } as never)
        .enableAnimations,
    ).toBe(true);
  });

  it("merges legacy hiddenNodes text with the Komari nodes selector", () => {
    expect(normalizeThemeSettings({}).hiddenNodes).toEqual([]);
    expect(
      normalizeThemeSettings({
        hiddenNodes: "节点A, 节点A\nuuid-1；节点B",
        hiddenNodeIds: ["uuid-1", "uuid-2"],
      } as never).hiddenNodes,
    ).toEqual(["节点A", "uuid-1", "节点B", "uuid-2"]);
  });

  it("normalizes Komari pingtasks arrays and keeps an empty selection automatic", () => {
    expect(normalizeThemeSettings({}).homepagePingTaskIds).toEqual([]);
    expect(
      normalizeThemeSettings({ homepagePingTasks: [3, 1, 3, -1, 2.5] } as never)
        .homepagePingTaskIds,
    ).toEqual([3, 1]);
    expect(
      normalizeThemeSettings({ homepagePingTasks: "[2,\"4\",2]" } as never)
        .homepagePingTaskIds,
    ).toEqual([2, 4]);
  });

  it("keeps legacy attention thresholds until the official full save removes the old key", () => {
    const mergedBeforeSave = normalizeThemeSettings({
      attentionCpuPct: 90,
      attentionMemoryPct: 90,
      attentionDiskPct: 90,
      attentionLossPct: 5,
      attentionTrafficRemainPct: 10,
      attentionExpireDays: 7,
      attentionThresholds: {
        cpuPct: 75,
        memoryPct: 76,
        diskPct: 77,
        lossPct: 4,
        trafficRemainPct: 12,
        expireDays: 9,
      },
    });
    expect(mergedBeforeSave.attentionThresholds).toEqual({
      cpuPct: 75,
      memoryPct: 76,
      diskPct: 77,
      lossPct: 4,
      trafficRemainPct: 12,
      expireDays: 9,
    });

    const afterSave = normalizeThemeSettings({
      attentionCpuPct: 80,
      attentionMemoryPct: 70,
      attentionDiskPct: 60,
      attentionLossPct: 3,
      attentionTrafficRemainPct: 15,
      attentionExpireDays: 5,
    });
    expect(afterSave.attentionThresholds).toEqual({
      cpuPct: 80,
      memoryPct: 70,
      diskPct: 60,
      lossPct: 3,
      trafficRemainPct: 15,
      expireDays: 5,
    });
  });

  it("parses homeGroupOrder from richtext and keeps array compatibility", () => {
    expect(normalizeThemeSettings({ homeGroupOrder: "B, A\nB" } as never).homeGroupOrder).toEqual([
      "B",
      "A",
    ]);
    expect(normalizeThemeSettings({ homeGroupOrder: ["Z", "Y"] }).homeGroupOrder).toEqual([
      "Z",
      "Y",
    ]);
  });

  it("defaults header brand and tab settings to current look, honors overrides", () => {
    // Doraemon 定制：标题栏/标签页可配置，缺失时保持现状。
    const base = normalizeThemeSettings({});
    expect(base.showBrandAvatar).toBe(true);
    expect(base.brandAvatarUrl).toBe("/images/brand-avatar.webp"); // v1.0.4 自带小图
    // 旧默认 /favicon.ico 自动迁移小图，自定义保留（custom 断言在下）。
    expect(normalizeThemeSettings({ brandAvatarUrl: "/favicon.ico" }).brandAvatarUrl).toBe("/images/brand-avatar.webp");
    expect(normalizeThemeSettings({ brandAvatarUrl: "" }).brandAvatarUrl).toBe("/images/brand-avatar.webp");
    expect(base.brandAvatarSize).toBe(30);
    expect(base.showBrandSlogan).toBe(true);
    expect(base.brandSlogan).toBe("我们的口号是：努力薅免费🐔，尽量不花钱。");
    expect(base.brandSloganShort).toBe("努力薅免费🐔");
    expect(base.brandSloganFontSize).toBe(14);
    expect(base.showBrandVersion).toBe(true);
    expect(base.tabTitle).toBe("");
    expect(base.tabFaviconUrl).toBe("/favicon.ico");

    const custom = normalizeThemeSettings({
      showBrandAvatar: false,
      brandAvatarUrl: " https://example.com/a.png ",
      brandAvatarSize: 999,
      brandSlogan: "",
      brandSloganFontSize: 1,
      showBrandVersion: false,
      tabTitle: " 我的标签 ",
      tabFaviconUrl: "",
    });
    expect(custom.showBrandAvatar).toBe(false);
    expect(custom.brandAvatarUrl).toBe("https://example.com/a.png");
    expect(custom.brandAvatarSize).toBe(64); // 夹到上限
    expect(custom.brandSlogan).toBe(""); // 清空口号 = 不显示，不回落默认
    expect(custom.brandSloganFontSize).toBe(10); // 夹到下限
    expect(custom.showBrandVersion).toBe(false);
    expect(custom.tabTitle).toBe("我的标签");
    expect(custom.tabFaviconUrl).toBe("/favicon.ico"); // URL 清空回落默认
    // v1.0.21：浅色默认恢复粉云蓝天自带图、深色自带图，纯色点阵作无图回退；
    // v1.0.18–1.0.20 旧默认（浅色无图）迁移回新默认，自定义保留。
    expect(base.backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    expect(normalizeThemeSettings({ backgroundImage: "|/images/bg-dark.webp" }).backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    // v1.0.23：旧默认整组自动迁移改名粉云图防缓存；移动端旧整组迁移为留空沿用桌面；
    // 浅色段单独旧路径只换该段，自定义深色段保留。
    const legacyBg = "/images/bg-light.webp|/images/bg-dark.webp";
    expect(normalizeThemeSettings({ backgroundImage: legacyBg }).backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    expect(normalizeThemeSettings({ backgroundImageMobile: legacyBg }).backgroundImageMobile).toBe("");
    expect(normalizeThemeSettings({ backgroundImage: "/images/bg-light.webp|https://example.com/dark.jpg" }).backgroundImage).toBe("/images/bg-light-pink.webp|https://example.com/dark.jpg");
    expect(normalizeThemeSettings({ backgroundImage: "/images/bg-light.webp" }).backgroundImage).toBe("/images/bg-light-pink.webp");
    // v1.0.27：深色纯色星空改名防缓存；旧默认整组迁移、移动端旧整组留空沿用桌面，
    // 深色段单独旧路径只换该段，自定义浅色段保留。
    expect(normalizeThemeSettings({ backgroundImage: "/images/bg-light-pink.webp|/images/bg-dark.webp" }).backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    expect(normalizeThemeSettings({ backgroundImageMobile: "/images/bg-light-pink.webp|/images/bg-dark.webp" }).backgroundImageMobile).toBe("");
    expect(normalizeThemeSettings({ backgroundImage: "https://example.com/light.jpg|/images/bg-dark.webp" }).backgroundImage).toBe("https://example.com/light.jpg|/images/bg-dark-starry.webp");
    expect(normalizeThemeSettings({ backgroundImage: "/images/bg-dark.webp" }).backgroundImage).toBe("/images/bg-dark-starry.webp");
    // 底部信息条电脑/手机默认都开，可分别关；旧单一开关关闭时两端都关，
    // 新键显式值优先于旧开关。
    expect(base.showVisitorInfoDesktop).toBe(true);
    expect(base.showVisitorInfoMobile).toBe(true);
    expect(normalizeThemeSettings({ showVisitorInfoDesktop: false }).showVisitorInfoDesktop).toBe(false);
    expect(normalizeThemeSettings({ showVisitorInfoMobile: false }).showVisitorInfoMobile).toBe(false);
    const legacyOff = normalizeThemeSettings({ showVisitorInfo: false });
    expect(legacyOff.showVisitorInfoDesktop).toBe(false);
    expect(legacyOff.showVisitorInfoMobile).toBe(false);
    expect(
      normalizeThemeSettings({ showVisitorInfo: false, showVisitorInfoMobile: true })
        .showVisitorInfoMobile,
    ).toBe(true);
    // 访客按钮默认开，显式 false 才隐藏。
    expect(base.showVisitorButton).toBe(true);
    expect(normalizeThemeSettings({ showVisitorButton: false }).showVisitorButton).toBe(false);
    // 柱子桶数默认 20，设置可改、夹到 8–40，留空回落默认。
    expect(base.pingBarBucketCount).toBe(20);
    expect(normalizeThemeSettings({ pingBarBucketCount: 24 }).pingBarBucketCount).toBe(24);
    expect(normalizeThemeSettings({ pingBarBucketCount: 99 }).pingBarBucketCount).toBe(40);
    expect(normalizeThemeSettings({ pingBarBucketCount: "" as unknown as number }).pingBarBucketCount).toBe(20);
    expect(normalizeThemeSettings({ backgroundImage: "https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/light.webp|https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/dark.jpg", backgroundImageMobile: "https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/light.webp|https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/dark.jpg" }).backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    expect(normalizeThemeSettings({ backgroundImage: "https://example.com/bg.jpg" }).backgroundImage).toBe("https://example.com/bg.jpg");
    // v1.0.10：第三方 php 随机图旧值桌面+移动都迁移本地图（特征匹配）。
    const legacyRandom = "https://example.com/api/acg/api.php|https://example.com/api/acg/api.php";
    const migrated = normalizeThemeSettings({ backgroundImage: legacyRandom, backgroundImageMobile: legacyRandom });
    expect(migrated.backgroundImage).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
    expect(migrated.backgroundImageMobile).toBe("/images/bg-light-pink.webp|/images/bg-dark-starry.webp");
  });

  it("defaults latency bar stops and offline card to current look, honors overrides", () => {
    // Doraemon 定制：延迟柱子配色 + 离线卡片可配置，缺失时保持现状。
    const base = normalizeThemeSettings({});
    expect(base.latencyBarStops).toEqual([
      { ms: 100, color: "#5da894" },
      { ms: 200, color: "#2fbf71" },
      { ms: 250, color: "#a8e063" },
      { ms: 300, color: "#f6c453" },
      { ms: 400, color: "#e8a04c" },
      { ms: 550, color: "#f45b6b" },
      { ms: 650, color: "#e60012" },
    ]);
    expect(base.lossBarStops).toEqual([
      { percent: 0, color: "#5da894" },
      { percent: 1, color: "#2fbf71" },
      { percent: 3, color: "#a8e063" },
      { percent: 5, color: "#f6c453" },
      { percent: 8, color: "#e8a04c" },
      { percent: 10, color: "#f45b6b" },
      { percent: 30, color: "#e60012" },
    ]);
    expect(base.timeoutBarColor).toBe("#991b1b"); // 纯超时默认深红
    expect(base.metricBarRedThresholdPct).toBe(90); // 指标变红阈值默认 90%
    expect(base.offlineCard).toEqual({
      text: "已离线",
      textColor: "#dc2626",
      textSize: 30,
      showSince: true,
      maskLightColor: "#cbd5e1", // 灰蓝磨砂，白蒙版在白卡上看不见
      maskLightOpacity: 88,
      maskDarkColor: "#0f172a",
      maskDarkOpacity: 88, // 深色整块蒙版更实
      // 圆角跟随卡片圆角、模糊跟随玻璃模糊、四边不内缩，不再单独配置。
    });

    const custom = normalizeThemeSettings({
      latencyBarStop1Ms: 80,
      latencyBarStop1Color: "00FF00",
      latencyBarStop6Ms: 500,
      latencyBarStop6Color: "bad",
      lossBarStop1Percent: 2,
      lossBarStop1Color: "00FF00",
      lossBarStop4Percent: "",
      lossBarStop4Color: "",
      offlineText: "",
      offlineTextColor: "#0000ff",
      offlineTextSize: 999,
      offlineShowSince: false,
      offlineMaskLightOpacity: 250,
      offlineMaskDarkColor: "nope",
      offlineMaskRadius: -3,
      timeoutBarColor: "",
    });
    expect(custom.latencyBarStops[0]).toEqual({ ms: 80, color: "#00ff00" });
    expect(custom.latencyBarStops[5]).toEqual({ ms: 500, color: "#f45b6b" }); // 颜色非法回落默认
    expect(custom.latencyBarStops[6]).toEqual({ ms: 650, color: "#e60012" }); // 旧配置无第7项用默认大红，排序后在末位
    // 自定义第 1 项 2% 排序后落在默认 1% 之后。
    expect(custom.lossBarStops[1]).toEqual({ percent: 2, color: "#00ff00" });
    // 丢包色标留空（阈值+颜色都空）回落内置默认，不会被当成阈值 0。
    expect(custom.lossBarStops[3]).toEqual({ percent: 5, color: "#f6c453" });
    expect(custom.lossBarStops[6]).toEqual({ percent: 30, color: "#e60012" }); // 旧配置无第7项用默认大红
    expect(custom.offlineCard.text).toBe(""); // 清空大字 = 不显示
    expect(custom.offlineCard.textColor).toBe("#0000ff");
    expect(custom.offlineCard.textSize).toBe(64); // 夹到上限
    expect(custom.offlineCard.showSince).toBe(false);
    expect(custom.offlineCard.maskLightOpacity).toBe(100); // 夹到上限
    expect(custom.offlineCard.maskDarkColor).toBe("#0f172a"); // 非法回落默认
    expect(custom.timeoutBarColor).toBe("#991b1b"); // 留空回落默认深红
    expect(normalizeThemeSettings({ timeoutBarColor: "#450a0a" }).timeoutBarColor).toBe("#450a0a");
    // 截图里三项（色标7阈值/色标7颜色/超时柱颜色）全留空，以及 7 档延迟+丢包
    // 阈值颜色全留空，都整组回落默认，不会被 Number("")===0 压成 0 档。
    const allEmpty = normalizeThemeSettings({
      latencyBarStop1Ms: "",
      latencyBarStop2Ms: "",
      latencyBarStop3Ms: "",
      latencyBarStop4Ms: "",
      latencyBarStop5Ms: "",
      latencyBarStop6Ms: "",
      latencyBarStop7Ms: "",
      latencyBarStop1Color: "",
      latencyBarStop2Color: "",
      latencyBarStop3Color: "",
      latencyBarStop4Color: "",
      latencyBarStop5Color: "",
      latencyBarStop6Color: "",
      latencyBarStop7Color: "",
      lossBarStop1Percent: "",
      lossBarStop2Percent: "",
      lossBarStop3Percent: "",
      lossBarStop4Percent: "",
      lossBarStop5Percent: "",
      lossBarStop6Percent: "",
      lossBarStop7Percent: "",
      timeoutBarColor: "",
    } as never);
    expect(allEmpty.latencyBarStops).toEqual(base.latencyBarStops);
    expect(allEmpty.lossBarStops).toEqual(base.lossBarStops);
    expect(allEmpty.timeoutBarColor).toBe("#991b1b");
    // 指标变红阈值可改：自定义生效，超范围夹到 1–100，留空/非法回落默认 90。
    expect(normalizeThemeSettings({ metricBarRedThresholdPct: 80 }).metricBarRedThresholdPct).toBe(80);
    expect(normalizeThemeSettings({ metricBarRedThresholdPct: 150 }).metricBarRedThresholdPct).toBe(100);
    expect(normalizeThemeSettings({ metricBarRedThresholdPct: "" as never }).metricBarRedThresholdPct).toBe(90);
    expect(normalizeThemeSettings({ metricBarRedThresholdPct: "bad" as never }).metricBarRedThresholdPct).toBe(90);
    // 旧默认延迟阈值已回填进面板时整组迁移到新默认；
    // 改过任意一项阈值的不迁移，自定义保留。
    const legacyLatency = normalizeThemeSettings({
      latencyBarStop1Ms: 50,
      latencyBarStop2Ms: 100,
      latencyBarStop3Ms: 150,
      latencyBarStop4Ms: 175,
      latencyBarStop5Ms: 200,
      latencyBarStop6Ms: 240,
      latencyBarStop7Ms: 400,
    }).latencyBarStops;
    expect(legacyLatency).toEqual(base.latencyBarStops);
    const customLatency = normalizeThemeSettings({
      latencyBarStop1Ms: 50,
      latencyBarStop2Ms: 100,
      latencyBarStop3Ms: 150,
      latencyBarStop4Ms: 175,
      latencyBarStop5Ms: 200,
      latencyBarStop6Ms: 260, // 改过一项，不迁移
      latencyBarStop7Ms: 400,
    }).latencyBarStops;
    expect(customLatency.map((stop) => stop.ms)).toEqual([50, 100, 150, 175, 200, 260, 400]);
    // v1.0.58：v1.0.57 旧默认（阈值+颜色都恰为旧默认）整组迁移到新分档；
    // 颜色改过的不迁移，阈值与自定义颜色都保留。
    const v1057 = {
      latencyBarStop1Ms: 50, latencyBarStop1Color: "#5da894",
      latencyBarStop2Ms: 100, latencyBarStop2Color: "#2fbf71",
      latencyBarStop3Ms: 150, latencyBarStop3Color: "#a8e063",
      latencyBarStop4Ms: 200, latencyBarStop4Color: "#f6c453",
      latencyBarStop5Ms: 340, latencyBarStop5Color: "#e8a04c",
      latencyBarStop6Ms: 450, latencyBarStop6Color: "#f45b6b",
      latencyBarStop7Ms: 650, latencyBarStop7Color: "#e60012",
    };
    expect(normalizeThemeSettings(v1057).latencyBarStops).toEqual(base.latencyBarStops);
    const v1057CustomColor = normalizeThemeSettings({
      ...v1057, latencyBarStop1Color: "#123456",
    }).latencyBarStops;
    expect(v1057CustomColor.map((stop) => stop.ms)).toEqual([50, 100, 150, 200, 340, 450, 650]);
    expect(v1057CustomColor[0].color).toBe("#123456");
    // 旧版 5 色标默认已保存进面板时整组迁移到新 7 色标（与延迟同色序）；
    // 自己改过任意一项的不迁移，保留自定义。
    const legacyLoss = normalizeThemeSettings({
      lossBarStop1Percent: 0,
      lossBarStop1Color: "#2da17f",
      lossBarStop2Percent: 5,
      lossBarStop2Color: "#ade256",
      lossBarStop3Percent: 8,
      lossBarStop3Color: "#f2ce3d",
      lossBarStop4Percent: 10,
      lossBarStop4Color: "#ed5d77",
      lossBarStop5Percent: 30,
      lossBarStop5Color: "#e60012",
    }).lossBarStops;
    expect(legacyLoss).toEqual(base.lossBarStops);
    const customLoss = normalizeThemeSettings({
      lossBarStop1Percent: 0,
      lossBarStop1Color: "#2da17f",
      lossBarStop2Percent: 5,
      lossBarStop2Color: "#ade256",
      lossBarStop3Percent: 8,
      lossBarStop3Color: "#f2ce3d",
      lossBarStop4Percent: 10,
      lossBarStop4Color: "#ff0000", // 改过一项，不迁移
      lossBarStop5Percent: 30,
      lossBarStop5Color: "#e60012",
    }).lossBarStops;
    expect(customLoss).toContainEqual({ percent: 10, color: "#ff0000" });
    expect(customLoss).toContainEqual({ percent: 0, color: "#2da17f" });
    // 延迟/丢包颜色共用一套：只改旧丢包颜色时两边一起用它，不丢自定义；
    // 两边都改过时以延迟颜色为准。
    const lossOnlyColor = normalizeThemeSettings({ lossBarStop1Color: "#123456" });
    expect(lossOnlyColor.latencyBarStops[0].color).toBe("#123456");
    expect(lossOnlyColor.lossBarStops[0].color).toBe("#123456");
    const bothColors = normalizeThemeSettings({
      latencyBarStop1Color: "#654321",
      lossBarStop1Color: "#123456",
    });
    expect(bothColors.latencyBarStops[0].color).toBe("#654321");
    expect(bothColors.lossBarStops[0].color).toBe("#654321");
    // 旧已保存配置（白 + 18%）迁移到新浅色蒙版默认；改过的不受影响。
    const legacy = normalizeThemeSettings({
      offlineMaskLightColor: "#ffffff",
      offlineMaskLightOpacity: 18,
      offlineMaskLightBlur: 4,
    }).offlineCard;
    expect(legacy.maskLightColor).toBe("#cbd5e1");
    expect(legacy.maskLightOpacity).toBe(88);
    // 上一版默认（灰蓝 45% + 模糊 6px）同样迁移到 88%。
    const prevDefault = normalizeThemeSettings({
      offlineMaskLightColor: "#cbd5e1",
      offlineMaskLightOpacity: 45,
      offlineMaskLightBlur: 6,
    }).offlineCard;
    expect(prevDefault.maskLightOpacity).toBe(88);
    const kept = normalizeThemeSettings({
      offlineMaskLightColor: "#ffffff",
      offlineMaskLightOpacity: 60,
    }).offlineCard;
    // 旧蒙版圆角/内缩/顶部键已删除配置，残留值直接忽略（整块拉满）。
    expect(
      normalizeThemeSettings({ offlineMaskRadius: 17, offlineMaskInset: 14, offlineMaskTop: 46 })
        .offlineCard,
    ).toEqual(base.offlineCard);
    // 深色旧默认 75% 迁移到更实的 88%，改过的保留。
    expect(
      normalizeThemeSettings({ offlineMaskDarkOpacity: 75 }).offlineCard.maskDarkOpacity,
    ).toBe(88);
    expect(
      normalizeThemeSettings({ offlineMaskDarkOpacity: 60 }).offlineCard.maskDarkOpacity,
    ).toBe(60);
    expect(kept.maskLightColor).toBe("#ffffff"); // 自己调高过就保留
    expect(kept.maskLightOpacity).toBe(60);
  });
});

describe("glass migration", () => {
  it("old surfaceOpacity 100 migrates to 35, custom kept", () => {
    expect(normalizeThemeSettings({ surfaceOpacity: 100 }).surfaceOpacity).toBe(35);
    expect(normalizeThemeSettings({ surfaceOpacity: 80 }).surfaceOpacity).toBe(80);
    expect(normalizeThemeSettings({}).overviewOpacity).toBe(30);
    expect(normalizeThemeSettings({}).glassBlur).toBe(20);
    // 旧默认总览 42 / 模糊 16 自动迁移，改过其它值保留。
    expect(normalizeThemeSettings({ overviewOpacity: 42 }).overviewOpacity).toBe(30);
    expect(normalizeThemeSettings({ overviewOpacity: 50 }).overviewOpacity).toBe(50);
    expect(normalizeThemeSettings({ glassBlur: 16 }).glassBlur).toBe(20);
    expect(normalizeThemeSettings({ glassBlur: 12 }).glassBlur).toBe(12);
    // 数字字段留空回落默认，不被 Number("")===0 压到下限/关掉阈值。
    const emptyNums = normalizeThemeSettings({
      brandAvatarSize: "",
      brandSloganFontSize: "",
      attentionCpuPct: "",
      offlineTextSize: "",
      offlineMaskLightOpacity: "",
      overviewTimeOrder: "",
    } as never);
    expect(emptyNums.brandAvatarSize).toBe(30);
    expect(emptyNums.brandSloganFontSize).toBe(14);
    expect(emptyNums.attentionThresholds.cpuPct).toBe(90);
    expect(emptyNums.offlineCard.textSize).toBe(30);
    expect(emptyNums.offlineCard.maskLightOpacity).toBe(88);
    expect(emptyNums.overviewCards.time.order).toBe(1);
    // 指标文字/数值颜色与字号缩放：默认、自定义、留空回落、夹范围。
    const base2 = normalizeThemeSettings({});
    expect(base2.metricLabelColorLight).toBe("#3f3f46");
    expect(base2.metricValueColorDark).toBe("#ffffff");
    expect(base2.fontScalePct).toBe(100);
    const custom2 = normalizeThemeSettings({ metricLabelColorLight: "#112233", fontScalePct: 999 });
    expect(custom2.metricLabelColorLight).toBe("#112233");
    expect(custom2.fontScalePct).toBe(130);
    expect(normalizeThemeSettings({ metricValueColorLight: "", fontScalePct: "" } as never).fontScalePct).toBe(100);
    // 旧半角冒号口号迁移全角，自定义保留。
    expect(
      normalizeThemeSettings({ brandSlogan: "我们的口号是:努力薅免费🐔，尽量不花钱。" }).brandSlogan,
    ).toBe("我们的口号是：努力薅免费🐔，尽量不花钱。");
  });
});

describe("overview 9 cards", () => {
  it("defaults 9 cards, migrates legacy third row, respects new saved settings", () => {
    const base = normalizeThemeSettings({});
    expect(Object.values(base.overviewCards).filter((c) => c.show)).toHaveLength(9);
    // v1.0.50 候选参数池：11 项默认关，后台打开后可排进顺序框（键名/中文名都认）。
    expect(Object.keys(base.overviewCards)).toHaveLength(20);
    const withCandidates = normalizeThemeSettings({
      overviewOfflineShow: true,
      overviewAvgCpuShow: true,
      overviewCardOrder: "离线节点,avgCpu,time",
    });
    expect(withCandidates.overviewCards.offline.show).toBe(true);
    expect(withCandidates.overviewCards.offline.order).toBe(1);
    expect(withCandidates.overviewCards.avgCpu.order).toBe(2);
    expect(withCandidates.overviewCards.regions.show).toBe(false);
    // 旧版第三行总连接(7)/临期(8)/免费(9) 已保存配置：临期/免费前移一位，
    // 付费卡补顺序 9 凑满 9 张；后端填入的付费默认字段不影响迁移判断。
    const legacy = normalizeThemeSettings({
      overviewConnectionsShow: true,
      overviewConnectionsOrder: 7,
      overviewConnectionsTitle: "总连接",
      overviewExpiringOrder: 8,
      overviewFreeNodesOrder: 9,
      overviewPaidNodesShow: true,
      overviewPaidNodesOrder: 9,
      overviewPaidNodesTitle: "付费节点",
    });
    expect(legacy.overviewCards.expiring.order).toBe(7);
    expect(legacy.overviewCards.freeNodes.order).toBe(8);
    expect(legacy.overviewCards.paidNodes).toEqual({
      show: true, title: "付费节点", order: 9,
    });
    expect(Object.values(legacy.overviewCards).filter((c) => c.show)).toHaveLength(9);
    // 新版明确关掉付费卡被尊重，不被迁移加回。
    const saved = normalizeThemeSettings({
      overviewExpiringOrder: 7,
      overviewFreeNodesOrder: 8,
      overviewPaidNodesShow: false,
      overviewPaidNodesOrder: 9,
      overviewPaidNodesTitle: "付费节点",
    });
    expect(saved.overviewCards.paidNodes.show).toBe(false);
    // 顺序合并成一个排序框：键名/中文名都认，漏填补后面；新框是默认值
    // 且旧 Order 偏离默认时按旧顺序迁移。
    const reordered = normalizeThemeSettings({
      overviewCardOrder: "paidNodes,当前时间,online",
    });
    expect(reordered.overviewCards.paidNodes.order).toBe(1);
    expect(reordered.overviewCards.time.order).toBe(2);
    expect(reordered.overviewCards.online.order).toBe(3);
    expect(reordered.overviewCards.bandwidth.order).toBe(4);
    const legacyOrder = normalizeThemeSettings({
      overviewCardOrder:
        "time,online,bandwidth,traffic,trafficUp,trafficDown,expiring,freeNodes,paidNodes",
      overviewTimeOrder: 9,
      overviewPaidNodesOrder: 1,
    });
    expect(legacyOrder.overviewCards.paidNodes.order).toBe(1);
    expect(legacyOrder.overviewCards.time.order).toBe(9);
    // 数值颜色合并成一个：只认新项明确填写；旧单卡颜色不迁移成共用色，
    // 带宽橙只属于带宽卡，其余卡恢复默认，别乱改。
    expect(normalizeThemeSettings({ overviewValueColor: "#112233" }).overviewValueColor).toBe("#112233");
    expect(
      normalizeThemeSettings({ overviewTrafficColor: "#445566" }).overviewValueColor,
    ).toBe("");
    expect(
      normalizeThemeSettings({
        overviewTrafficColor: "#445566",
        overviewBandwidthColor: "#f97316",
      }).overviewValueColor,
    ).toBe("");
    // v1.0.10 已把带宽橙迁进共用色并保存过的，该迁移签名按留空处理。
    expect(
      normalizeThemeSettings({ overviewValueColor: "#f97316" }).overviewValueColor,
    ).toBe("");
    expect(
      normalizeThemeSettings({ overviewValueColor: "F97316" }).overviewValueColor,
    ).toBe("");
    expect(base.overviewValueColor).toBe("");
    // 旧自定义标题保留。
    expect(
      normalizeThemeSettings({ overviewTimeTitle: "时钟" }).overviewCards.time.title,
    ).toBe("时钟");
  });
});
