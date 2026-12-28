import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_THEME_SETTINGS } from "@/utils/themeSettings";
import { DEFAULT_DARK_DEPTH, METRIC_COLOR_META } from "@/hooks/useMetricColors";
import { DEFAULT_ATTENTION_THRESHOLDS } from "@/utils/nodeAttention";

type ManagedField = {
  type: string;
  key?: string;
  name?: string | Record<string, string>;
  default?: unknown;
  options?: string;
  help?: string | Record<string, string>;
};

type ThemeManifest = {
  configuration?: {
    type?: string;
    data?: ManagedField[];
  };
};

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), "komari-theme.json"), "utf8"),
) as ThemeManifest;

const REQUIRED_COMPLEX_KEYS = [
  "homeGroupOrder",
  "hiddenNodeIds",
  "homepagePingTasks",
  "attentionCpuPct",
  "attentionMemoryPct",
  "attentionDiskPct",
  "attentionLossPct",
  "attentionTrafficRemainPct",
  "attentionExpireDays",
  "darkDepth",
  ...METRIC_COLOR_META.map((entry) => entry.flatKey),
] as const;

describe("komari-theme.json managed configuration", () => {
  it("declares managed configuration with multiple title tabs", () => {
    expect(manifest.configuration?.type).toBe("managed");
    const data = manifest.configuration?.data ?? [];
    expect(data.length).toBeGreaterThan(0);

    const titles = data.filter((item) => item.type === "title");
    // Doraemon 定制：主题设置标签合并为 5 个（外观/配色/首页/卡片/详情），
    // 延迟/丢包柱子配色并入配色，标题栏/视图/背景并入外观，总览/节点并入首页，
    // Ping/离线卡片并入卡片，不再一堆小标签。
    expect(
      titles.map((item) =>
        typeof item.name === "object" ? item.name["zh-CN"] : item.name,
      ),
    ).toEqual(["外观", "配色", "首页", "卡片", "详情"]);
    // title/textbox 行不应带 key，避免污染 theme_settings。
    for (const staticItem of data.filter(
      (item) => item.type === "title" || item.type === "textbox",
    )) {
      expect(staticItem.key).toBeUndefined();
    }
    expect(data.some((item) => item.type === "textbox")).toBe(true);
  });

  it("keeps non-title keys unique and covers complex migration fields", () => {
    const data = manifest.configuration?.data ?? [];
    const keys = data
      .filter((item) => item.type !== "title")
      .map((item) => item.key)
      .filter((key): key is string => typeof key === "string" && key.length > 0);

    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);

    for (const key of REQUIRED_COMPLEX_KEYS) {
      expect(keys).toContain(key);
    }
  });

  it("aligns scalar defaults with source DEFAULT_THEME_SETTINGS / metric defaults", () => {
    const data = manifest.configuration?.data ?? [];
    const byKey = new Map(
      data
        .filter((item) => item.type !== "title" && typeof item.key === "string")
        .map((item) => [item.key as string, item]),
    );

    const expectDefault = (key: string, value: unknown) => {
      expect(byKey.get(key)?.default, key).toEqual(value);
    };

    expectDefault("defaultAppearance", DEFAULT_THEME_SETTINGS.defaultAppearance);
    expectDefault("desktopNodeViewMode", DEFAULT_THEME_SETTINGS.desktopNodeViewMode);
    expectDefault("mobileNodeViewMode", DEFAULT_THEME_SETTINGS.mobileNodeViewMode);
    expectDefault("listDefaultColumns", DEFAULT_THEME_SETTINGS.listDefaultColumns.join(","));
    expectDefault("enableAdminButton", DEFAULT_THEME_SETTINGS.enableAdminButton);
    expectDefault("enableAnimations", DEFAULT_THEME_SETTINGS.enableAnimations);
    expectDefault("showPingChart", DEFAULT_THEME_SETTINGS.showPingChart);
    expectDefault("showWorldMap", DEFAULT_THEME_SETTINGS.showWorldMap);
    expectDefault("timeoutBarColor", DEFAULT_THEME_SETTINGS.timeoutBarColor);
    // 详情标签全部字段默认与源码对齐（一项不漏）。
    for (const key of [
      "detailShowStatus",
      "detailShowHardware",
      "detailShowSystem",
      "detailShowGpu",
      "detailShowRealtimeNetwork",
      "detailShowTodayTraffic",
      "detailShowTotalTraffic",
      "detailShowConnections",
      "detailShowLoad",
      "detailShowLoadChart",
      "detailShowIp",
      "detailShowPrice",
      "maskPriceIp",
    ] as const) {
      expectDefault(key, DEFAULT_THEME_SETTINGS[key]);
    }
    expectDefault("showHomeOverview", DEFAULT_THEME_SETTINGS.showHomeOverview);
    expectDefault("showGroupTabs", DEFAULT_THEME_SETTINGS.showGroupTabs);
    expectDefault("showRegionBar", DEFAULT_THEME_SETTINGS.showRegionBar);
    expectDefault("showCardGroup", DEFAULT_THEME_SETTINGS.showCardGroup);
    expectDefault("enableHomeSort", DEFAULT_THEME_SETTINGS.enableHomeSort);
    expectDefault("homeSortField", DEFAULT_THEME_SETTINGS.homeSortField);
    expectDefault("homeSortDirection", DEFAULT_THEME_SETTINGS.homeSortDirection);
    expectDefault("offlineNodePosition", DEFAULT_THEME_SETTINGS.offlineNodePosition);
    expectDefault("enableAttentionSort", DEFAULT_THEME_SETTINGS.enableAttentionSort);
    expectDefault("showNodeHistory", DEFAULT_THEME_SETTINGS.showNodeHistory);
    expectDefault("showVisitorInfoDesktop", DEFAULT_THEME_SETTINGS.showVisitorInfoDesktop);
    expectDefault("showVisitorInfoMobile", DEFAULT_THEME_SETTINGS.showVisitorInfoMobile);
    // 旧版单一信息条开关已拆分，不再出现在设置里。
    expect((manifest.configuration?.data ?? []).some((item) => item.key === "showVisitorInfo")).toBe(false);
    expectDefault("showVisitorButton", DEFAULT_THEME_SETTINGS.showVisitorButton);
    expectDefault("compactShowTrafficTotal", DEFAULT_THEME_SETTINGS.compactShowTrafficTotal);
    expectDefault("compactShowBilling", DEFAULT_THEME_SETTINGS.compactShowBilling);
    expectDefault("compactShowUptime", DEFAULT_THEME_SETTINGS.compactShowUptime);
    expectDefault("showConnections", DEFAULT_THEME_SETTINGS.showConnections);
    // Doraemon 定制：三网胶囊四视图合一设置项，一个项管四视图，旧四开关不再出现在设置里。
    expectDefault("showPingTaskTabsViews", "large,compact,mini");
    for (const oldKey of [
      "showPingTaskTabsLarge",
      "showPingTaskTabsCompact",
      "showPingTaskTabsMini",
      "showPingTaskTabsList",
    ]) {
      expect((manifest.configuration?.data ?? []).some((item) => item.key === oldKey)).toBe(false);
    }
    expectDefault("showSpeedBlock", DEFAULT_THEME_SETTINGS.showSpeedBlock);
    expectDefault("showTrafficBlock", DEFAULT_THEME_SETTINGS.showTrafficBlock);
    expectDefault("showBillingBlock", DEFAULT_THEME_SETTINGS.showBillingBlock);
    expectDefault("detailChartUnit", DEFAULT_THEME_SETTINGS.detailChartUnit);
    expectDefault("detailNetworkUnit", DEFAULT_THEME_SETTINGS.detailNetworkUnit);
    expectDefault("detailSplitLayout", DEFAULT_THEME_SETTINGS.detailSplitLayout);
    // Doraemon 定制：标题栏/标签页设置默认值与源码对齐。
    expectDefault("showBrandAvatar", DEFAULT_THEME_SETTINGS.showBrandAvatar);
    expectDefault("brandAvatarUrl", DEFAULT_THEME_SETTINGS.brandAvatarUrl);
    expectDefault("brandAvatarSize", DEFAULT_THEME_SETTINGS.brandAvatarSize);
    expectDefault("showBrandSlogan", DEFAULT_THEME_SETTINGS.showBrandSlogan);
    expectDefault("brandSlogan", DEFAULT_THEME_SETTINGS.brandSlogan);
    expectDefault("brandSloganShort", DEFAULT_THEME_SETTINGS.brandSloganShort);
    expectDefault("brandSloganFontSize", DEFAULT_THEME_SETTINGS.brandSloganFontSize);
    expectDefault("showBrandVersion", DEFAULT_THEME_SETTINGS.showBrandVersion);
    expectDefault("tabTitle", DEFAULT_THEME_SETTINGS.tabTitle);
    expectDefault("tabFaviconUrl", DEFAULT_THEME_SETTINGS.tabFaviconUrl);
    // Doraemon 定制：延迟柱子色标 + 离线卡片默认值与源码对齐。
    DEFAULT_THEME_SETTINGS.latencyBarStops.forEach((stop, index) => {
      expectDefault(`latencyBarStop${index + 1}Ms`, stop.ms);
      expectDefault(`latencyBarStop${index + 1}Color`, stop.color);
    });
    // 丢包只留阈值，颜色与延迟色标共用一套（旧 lossBarStop*Color 不再出现）。
    DEFAULT_THEME_SETTINGS.lossBarStops.forEach((stop, index) => {
      expectDefault(`lossBarStop${index + 1}Percent`, stop.percent);
      expect(byKey.has(`lossBarStop${index + 1}Color`)).toBe(false);
    });
    expectDefault("offlineText", DEFAULT_THEME_SETTINGS.offlineCard.text);
    expectDefault("offlineTextColor", DEFAULT_THEME_SETTINGS.offlineCard.textColor);
    expectDefault("offlineTextSize", DEFAULT_THEME_SETTINGS.offlineCard.textSize);
    expectDefault("offlineShowSince", DEFAULT_THEME_SETTINGS.offlineCard.showSince);
    expectDefault("offlineMaskLightColor", DEFAULT_THEME_SETTINGS.offlineCard.maskLightColor);
    expectDefault("offlineMaskLightOpacity", DEFAULT_THEME_SETTINGS.offlineCard.maskLightOpacity);
    expectDefault("offlineMaskDarkColor", DEFAULT_THEME_SETTINGS.offlineCard.maskDarkColor);
    expectDefault("offlineMaskDarkOpacity", DEFAULT_THEME_SETTINGS.offlineCard.maskDarkOpacity);
    expectDefault("enableBackgroundImage", DEFAULT_THEME_SETTINGS.enableBackgroundImage);
    expectDefault("backgroundImage", DEFAULT_THEME_SETTINGS.backgroundImage);
    expectDefault("backgroundImageMobile", DEFAULT_THEME_SETTINGS.backgroundImageMobile);
    // Doraemon 定制：总览九卡只留显隐开关 + 一个顺序框 + 一个共用数值颜色。
    (["Time", "Online", "Bandwidth", "Traffic", "TrafficUp", "TrafficDown", "Expiring", "FreeNodes", "PaidNodes"] as const).forEach(
      (suffix, index) => {
        const key = (["time", "online", "bandwidth", "traffic", "trafficUp", "trafficDown", "expiring", "freeNodes", "paidNodes"] as const)[index];
        expectDefault(`overview${suffix}Show`, DEFAULT_THEME_SETTINGS.overviewCards[key].show);
        for (const tail of ["Order", "Title", "Color"]) {
          expect(byKey.has(`overview${suffix}${tail}`)).toBe(false);
        }
      },
    );
    expectDefault(
      "overviewCardOrder",
      "time,online,bandwidth,traffic,trafficUp,trafficDown,expiring,freeNodes,paidNodes",
    );
    expectDefault("overviewValueColor", DEFAULT_THEME_SETTINGS.overviewValueColor);
    expectDefault("overviewOnlineValueColor", "#147b44");
    expectDefault("backgroundAlignment", DEFAULT_THEME_SETTINGS.backgroundAlignment);
    expectDefault("backgroundColorLight", DEFAULT_THEME_SETTINGS.backgroundColorLight);
    expectDefault("backgroundColorDark", DEFAULT_THEME_SETTINGS.backgroundColorDark);
    expectDefault("surfaceOpacity", DEFAULT_THEME_SETTINGS.surfaceOpacity);
    expectDefault("overviewOpacity", DEFAULT_THEME_SETTINGS.overviewOpacity);
    expectDefault("glassBlur", DEFAULT_THEME_SETTINGS.glassBlur);
    expectDefault("homeGroupOrder", "");
    expectDefault("hiddenNodeIds", "[]");
    expectDefault("homepagePingTasks", "[]");
    expectDefault("attentionCpuPct", DEFAULT_ATTENTION_THRESHOLDS.cpuPct);
    expectDefault("attentionMemoryPct", DEFAULT_ATTENTION_THRESHOLDS.memoryPct);
    expectDefault("attentionDiskPct", DEFAULT_ATTENTION_THRESHOLDS.diskPct);
    expectDefault("attentionLossPct", DEFAULT_ATTENTION_THRESHOLDS.lossPct);
    expectDefault("attentionTrafficRemainPct", DEFAULT_ATTENTION_THRESHOLDS.trafficRemainPct);
    expectDefault("attentionExpireDays", DEFAULT_ATTENTION_THRESHOLDS.expireDays);
    expectDefault("darkDepth", DEFAULT_DARK_DEPTH);
    // Doraemon 定制：指标变红阈值默认 90 与源码对齐。
    expectDefault("metricBarRedThresholdPct", DEFAULT_THEME_SETTINGS.metricBarRedThresholdPct);
    // Doraemon 定制：指标文字/数值颜色浅深 + 全局字号缩放默认与源码对齐。
    expectDefault("metricLabelColorLight", DEFAULT_THEME_SETTINGS.metricLabelColorLight);
    expectDefault("metricLabelColorDark", DEFAULT_THEME_SETTINGS.metricLabelColorDark);
    expectDefault("metricValueColorLight", DEFAULT_THEME_SETTINGS.metricValueColorLight);
    expectDefault("metricValueColorDark", DEFAULT_THEME_SETTINGS.metricValueColorDark);
    expectDefault("fontScalePct", DEFAULT_THEME_SETTINGS.fontScalePct);
    for (const key of ["cardRadiusPx","cardGapPx","cardMinWidthPx","metricBarHeightPx","pingBarBucketCount","dataRefreshSec"] as const) {
      expectDefault(key, DEFAULT_THEME_SETTINGS[key]);
    }

    // 指标颜色回填实际色值（浅色|深色双值），不再空默认。
    for (const { flatKey } of METRIC_COLOR_META) {
      expect(byKey.get(flatKey)?.default, flatKey).toMatch(/^#[0-9a-f]{6}\|#[0-9a-f]{6}$/);
    }
    // 背景对齐是下拉，默认值在选项里；列表默认列挪到首页标签。
    const bgAlign = byKey.get("backgroundAlignment");
    expect(bgAlign?.type).toBe("select");
    expect(bgAlign?.options?.split(",")).toContain(bgAlign?.default);
    const dataAll = manifest.configuration?.data ?? [];
    const tabOf = (key: string) => {
      let tab = "";
      for (const item of dataAll) {
        if (item.type === "title") tab = typeof item.name === "object" ? item.name["zh-CN"] : (item.name ?? "");
        if (item.key === key) return tab;
      }
      return tab;
    };
    expect(tabOf("listDefaultColumns")).toBe("首页");
    expect(tabOf("overviewCardOrder")).toBe("首页");
  });

  // Doraemon 定制：每个配置项的说明必须写清默认值（空默认写明留空效果/兜底）。
  it("documents the default value in every field help", () => {
    const data = manifest.configuration?.data ?? [];
    for (const item of data) {
      if (!item.key) continue;
      const help = item.help as Record<string, string> | undefined;
      expect(help?.["zh-CN"], item.key).toContain("默认：");
      expect(help?.en, item.key).toContain("Default:");
      if (typeof item.default === "boolean") {
        expect(help?.["zh-CN"], item.key).toContain(item.default ? "默认：开" : "默认：关");
      } else if (typeof item.default === "number") {
        expect(help?.["zh-CN"], item.key).toContain(`默认：${item.default}`);
      } else if (typeof item.default === "string" && item.default !== "") {
        expect(help?.["zh-CN"], item.key).toContain(item.default);
      } else {
        // 空默认必须写明留空的效果/兜底，不能只写「默认：留空」。
        expect(help?.["zh-CN"], item.key).toMatch(/默认：留空（.+）/);
      }
    }
  });

  // Doraemon 定制：颜色默认值在分组 textbox 图例里以该颜色为底色的色块显示色号
  // （面板 help 为纯文本转义渲染，只有 textbox 的 name 按 HTML 渲染；
  //  色块带灰描边，浅色/白色在浅色后台也可见，文字黑白自动对比）。
  it("shows every help/default color as a swatch chip in textbox legends", () => {
    const data = manifest.configuration?.data ?? [];
    for (const lang of ["zh-CN", "en"] as const) {
      const textboxHtml = data
        .filter((item) => item.type === "textbox")
        .map((item) => (item.name as Record<string, string>)[lang])
        .join("\n");
      // 全部字段 help 与字符串默认值里出现的每个色号都必须有色块。
      const needed = new Set<string>();
      for (const item of data) {
        if (!item.key) continue;
        const help = (item.help as Record<string, string> | undefined)?.[lang] ?? "";
        for (const hex of help.match(/#[0-9a-f]{6}/gi) ?? []) needed.add(hex.toLowerCase());
        if (typeof item.default === "string") {
          for (const hex of item.default.match(/#[0-9a-f]{6}/gi) ?? []) {
            needed.add(hex.toLowerCase());
          }
        }
      }
      expect(needed.size, lang).toBeGreaterThan(30);
      for (const hex of needed) {
        expect(textboxHtml, `${lang} ${hex}`).toContain(`background:${hex}`);
        expect(textboxHtml, `${lang} ${hex}`).toContain(`>${hex}</span>`);
      }
      // 每个色块都带描边（浅色可见）。
      for (const [, style] of textboxHtml.matchAll(/<span style="([^"]*)">#[0-9a-f]{6}<\/span>/g)) {
        expect(style, lang).toContain("border:1px solid");
      }
    }
    // 代码默认色同样在图例里。
    const textboxHtml = data
      .filter((item) => item.type === "textbox")
      .map((item) => (item.name as Record<string, string>)["zh-CN"])
      .join("\n");
    const colorDefaults = [
      ...DEFAULT_THEME_SETTINGS.latencyBarStops.map((stop) => stop.color),
      ...DEFAULT_THEME_SETTINGS.lossBarStops.map((stop) => stop.color),
      DEFAULT_THEME_SETTINGS.timeoutBarColor,
      DEFAULT_THEME_SETTINGS.offlineCard.textColor,
      DEFAULT_THEME_SETTINGS.offlineCard.maskLightColor,
      DEFAULT_THEME_SETTINGS.offlineCard.maskDarkColor,
    ];
    for (const hex of colorDefaults) {
      expect(textboxHtml, hex).toContain(`background:${hex}`);
    }
  });

  it("uses Komari 1.4.3 selectors for nodes and Ping tasks", () => {
    const data = manifest.configuration?.data ?? [];
    const byKey = new Map(
      data
        .filter((item) => typeof item.key === "string")
        .map((item) => [item.key as string, item]),
    );

    expect(byKey.get("hiddenNodeIds")?.type).toBe("nodes");
    expect(byKey.get("homepagePingTasks")?.type).toBe("pingtasks");
  });
});
