import type { ThemeSettings } from "@/types/komari";
import {
  DEFAULT_BACKGROUND_ALIGNMENT,
  DEFAULT_GLASS_BLUR,
  DEFAULT_OVERVIEW_OPACITY,
  DEFAULT_SURFACE_OPACITY,
  normalizeBackgroundAlignment,
  normalizeBackgroundUrl,
  normalizeGlassBlur,
  normalizeOverviewOpacity,
  normalizeSurfaceOpacity,
} from "@/utils/background";
import { normalizeNodeIdentityList } from "@/utils/nodeIdentity";
import { normalizeHomeGroupOrder } from "@/utils/homeNodes";
import {
  HOME_SORT_NATURAL_DIRECTION,
  isHomeSortDirection,
  isOfflineNodePosition,
  isHomeSortField,
  type HomeSortDirection,
  type HomeSortField,
  type OfflineNodePosition,
} from "@/utils/homeSort";
import {
  DEFAULT_ATTENTION_THRESHOLDS,
  normalizeAttentionThresholds,
  type AttentionThresholds,
} from "@/utils/nodeAttention";
import {
  DEFAULT_LIST_COLUMNS,
  normalizeListColumns,
  type NodeFieldId,
} from "@/utils/nodeFields";
import {
  DEFAULT_LATENCY_BAR_STOPS,
  DEFAULT_LOSS_BAR_STOPS,
  DEFAULT_METRIC_BAR_RED_THRESHOLD_PCT,
  DEFAULT_TIMEOUT_BAR_COLOR,
  normalizeLatencyBarStops,
  normalizeLossBarStops,
  normalizeMetricBarRedThresholdPct,
  normalizeTimeoutBarColor,
  type LatencyBarStop,
  type LossBarStop,
} from "@/utils/metricTone";

export type Appearance = "system" | "light" | "dark";
export type NodeViewMode = "large" | "compact" | "mini" | "list";
export type DetailChartUnit = "percent" | "bytes";
// 只保留两个单位族，各族内自适应进位；旧存储值 "auto" 归一化到 mbs（见 normalize）。
export type DetailNetworkUnit = "mbs" | "mbps";

/** Doraemon 定制：离线卡片（大字/蒙版）可配置，默认值 = 当前调好的效果。 */
export interface OfflineCardSettings {
  /** 离线大字文字，清空 = 不显示大字。 */
  text: string;
  textColor: string;
  textSize: number;
  showSince: boolean;
  maskLightColor: string;
  /** 浅色蒙版不透明度 0–100（%）。 */
  maskLightOpacity: number;
  maskDarkColor: string;
  maskDarkOpacity: number;
  // Doraemon 定制 v1.0.10：蒙版圆角跟随「卡片圆角」、模糊跟随「玻璃模糊」、
  // 四边不内缩整块拉满，不再单独配置（旧 offlineMask*Blur/Radius/Inset/Top 忽略）。
}

export const DEFAULT_OFFLINE_CARD: OfflineCardSettings = {
  text: "已离线",
  textColor: "#dc2626",
  textSize: 30,
  showSince: true,
  // Doraemon 定制：浅色蒙版默认灰蓝磨砂 88%（72% 仍太透明，用户反馈后继续加深）。
  maskLightColor: "#cbd5e1",
  maskLightOpacity: 88,
  maskDarkColor: "#0f172a",
  // Doraemon 定制：深色整块蒙版更实（75% 仍偏透，用户要求减小透明度），与浅色同为 88%。
  maskDarkOpacity: 88,
};

/** Doraemon 定制 v1.0.10：总览九卡设置瘦身——每卡只留显隐开关，顺序合并成
 *  一个排序文本框（overviewCardOrder），数值颜色合并成一个（overviewValueColor，
 *  空 = 保持当前样子：只有实时带宽图标橙色、数字随速率变色，其余主题文字色，
 *  别把带宽的橙色扩到九卡）；标题不再单独配置，
 *  旧 overview*Title 自定义标题仍会被读取保留。 */
export interface OverviewCardSettings {
  show: boolean;
  title: string;
  order: number;
}
export type OverviewCardKey =
  | "time" | "online" | "bandwidth" | "traffic" | "trafficUp" | "trafficDown"
  | "expiring" | "freeNodes" | "paidNodes"
  // Doraemon 定制 v1.0.50：候选参数池（后台逐项开关，默认关，打开后可替换九卡中任意一张）。
  | "offline" | "regions" | "groups" | "connections"
  | "avgCpu" | "avgRam" | "avgDisk" | "totalRam" | "totalDisk"
  | "bandwidthUp" | "bandwidthDown";
// Doraemon 定制：总览左半 3 行×3 列共 9 小卡，默认顺序如下；每卡可显隐，顺序由 overviewCardOrder 排序框统一调。
export const DEFAULT_OVERVIEW_CARDS: Record<OverviewCardKey, OverviewCardSettings> = {
  time: { show: true, title: "当前时间", order: 1 },
  online: { show: true, title: "在线节点", order: 2 },
  bandwidth: { show: true, title: "实时带宽", order: 3 },
  traffic: { show: true, title: "累计流量", order: 4 },
  trafficUp: { show: true, title: "上传流量", order: 5 },
  trafficDown: { show: true, title: "下载流量", order: 6 },
  // Doraemon 定制：第三行临期/免费/付费（免费与付费拆成两张卡，不再有总连接卡）。
  expiring: { show: true, title: "临期节点", order: 7 },
  freeNodes: { show: true, title: "免费节点", order: 8 },
  paidNodes: { show: true, title: "付费节点", order: 9 },
  // 候选参数默认关：后台打开开关后排在九卡之后，有地图只显示前 9 张，
  // 想让候选卡上屏需关掉一张默认卡或在顺序框里把它排到前面。
  offline: { show: false, title: "离线节点", order: 10 },
  regions: { show: false, title: "地区数", order: 11 },
  groups: { show: false, title: "分组数", order: 12 },
  connections: { show: false, title: "总连接", order: 13 },
  avgCpu: { show: false, title: "平均CPU", order: 14 },
  avgRam: { show: false, title: "平均内存", order: 15 },
  avgDisk: { show: false, title: "平均硬盘", order: 16 },
  totalRam: { show: false, title: "总内存", order: 17 },
  totalDisk: { show: false, title: "总硬盘", order: 18 },
  bandwidthUp: { show: false, title: "实时上传", order: 19 },
  bandwidthDown: { show: false, title: "实时下载", order: 20 },
};

/**
 * Doraemon 定制：总览数值颜色按明暗适配。
 * 已保存的浅色深字（如 #111827）切到深色卡上对比太低，几乎看不见；
 * 深色下把过暗颜色向近白自动提亮（极暗色直接近白，亮色如带宽橙原样保留），
 * 浅色始终用保存色原样，不改用户配置本身。
 */
export function resolveOverviewValueColor(
  color: string,
  appearance: "light" | "dark",
): string {
  if (appearance !== "dark" || !color) return color;
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return color;
  const rgb = [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16));
  const luminance = (channels: number[]) => {
    const linear = channels.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const current = luminance(rgb);
  if (current >= 0.3) return color;
  if (current <= 0.03) return "#f8fafc";
  // 向近白混合到足够亮，尽量保留原色相（如深红提亮成浅红）。
  const target = [248, 250, 252];
  for (let t = 0.05; t <= 1; t += 0.05) {
    const mixed = rgb.map((v, i) => Math.round(v + (target[i] - v) * t));
    if (luminance(mixed) >= 0.3 || t >= 1) {
      return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    }
  }
  return "#f8fafc";
}

export interface ResolvedThemeSettings {
  defaultAppearance: Appearance;
  desktopNodeViewMode: NodeViewMode;
  mobileNodeViewMode: NodeViewMode;
  enableAdminButton: boolean;
  /** Doraemon 定制 v1.0.10：动效合并为一个开关（界面+数据），旧双开关迁移。 */
  enableAnimations: boolean;
  enableIconAnimations: boolean;
  enableDataAnimations: boolean;
  showPingChart: boolean;
  showHomeOverview: boolean;
  /** Doraemon 定制：世界地图点亮卡显隐。 */
  showWorldMap: boolean;
  showGroupTabs: boolean;
  showRegionBar: boolean;
  showCardGroup: boolean;
  homeGroupOrder: string[];
  listDefaultColumns: NodeFieldId[];
  enableHomeSort: boolean;
  homeSortField: HomeSortField;
  homeSortDirection: HomeSortDirection;
  /** Doraemon 定制：离线节点位置（置顶/置底/原位置）。 */
  offlineNodePosition: OfflineNodePosition;
  enableAttentionSort: boolean;
  showNodeHistory: boolean;
  /** Doraemon 定制：底部访客信息条分电脑版/手机版显隐，默认都开。 */
  showVisitorInfoDesktop: boolean;
  showVisitorInfoMobile: boolean;
  /** Doraemon 定制：左侧「访客」按钮及访客卡显隐，默认开。 */
  showVisitorButton: boolean;
  attentionThresholds: AttentionThresholds;
  compactShowTrafficTotal: boolean;
  compactShowBilling: boolean;
  compactShowUptime: boolean;
  showConnections: boolean;
  /** Doraemon 定制：三网（Ping 任务）胶囊按视图单独显隐。 */
  showPingTaskTabsLarge: boolean;
  showPingTaskTabsCompact: boolean;
  showPingTaskTabsMini: boolean;
  showPingTaskTabsList: boolean;
  /** Doraemon 定制：大卡网速/流量/到期三块显隐。 */
  showSpeedBlock: boolean;
  showTrafficBlock: boolean;
  showBillingBlock: boolean;
  detailChartUnit: DetailChartUnit;
  detailNetworkUnit: DetailNetworkUnit;
  detailSplitLayout: boolean;
  /** Doraemon 定制：详情页各块显隐，默认开。 */
  detailShowStatus: boolean;
  detailShowHardware: boolean;
  detailShowSystem: boolean;
  detailShowGpu: boolean;
  detailShowRealtimeNetwork: boolean;
  detailShowTodayTraffic: boolean;
  detailShowTotalTraffic: boolean;
  detailShowConnections: boolean;
  detailShowLoad: boolean;
  detailShowLoadChart: boolean;
  /** Doraemon 定制：详情页 IP 显隐（仅登录态显示），默认开。 */
  detailShowIp: boolean;
  /** Doraemon 定制：详情页价格行显隐，默认开；脱敏由 maskPriceIp 控制。 */
  detailShowPrice: boolean;
  /** Doraemon 定制：价格/IP 打码，默认关。 */
  maskPriceIp: boolean;
  hiddenNodes: string[];
  homepagePingTaskIds: number[];
  // Doraemon 定制：标题栏头像/口号/版本号 + 浏览器标签页标题/favicon，均可在主题设置改。
  showBrandAvatar: boolean;
  brandAvatarUrl: string;
  brandAvatarSize: number;
  showBrandSlogan: boolean;
  brandSlogan: string;
  brandSloganShort: string;
  brandSloganFontSize: number;
  showBrandVersion: boolean;
  /** 空字符串 = 跟站点名。 */
  tabTitle: string;
  tabFaviconUrl: string;
  // Doraemon 定制：延迟柱子 6 个色标（阈值 ms + 颜色）、丢包柱子 4 个色标
  // （阈值 % + 颜色）与离线卡片，均可在主题设置改，留空回落内置默认。
  latencyBarStops: LatencyBarStop[];
  lossBarStops: LossBarStop[];
  /** 纯超时柱颜色（默认深红 #991b1b，比大红还深）。 */
  timeoutBarColor: string;
  /** Doraemon 定制：指标进度条变红阈值（%），默认 90。 */
  metricBarRedThresholdPct: number;
  offlineCard: OfflineCardSettings;
  overviewCards: Record<OverviewCardKey, OverviewCardSettings>;
  /** Doraemon 定制 v1.0.10：总览九卡共用一个数值颜色，空 = 保持当前样子。 */
  overviewValueColor: string;
  /** Doraemon 定制 v1.0.71：在线节点卡数字颜色（绑卡片 key，不按位置），默认深绿色。 */
  overviewOnlineValueColor: string;
  enableBackgroundImage: boolean;
  backgroundImage: string;
  backgroundImageMobile: string;
  backgroundAlignment: string;
  /** Doraemon 定制 v1.0.5：无背景图/图加载中或失败时的背景色（浅/深）。 */
  backgroundColorLight: string;
  backgroundColorDark: string;
  /** Doraemon 定制：指标文字（标签）/数值颜色，浅深分别可配。 */
  metricLabelColorLight: string;
  metricLabelColorDark: string;
  metricValueColorLight: string;
  metricValueColorDark: string;
  /** Doraemon 定制：全局字号缩放 %（80–130，默认 100）。 */
  fontScalePct: number;
  /** Doraemon 定制：写死项可配——卡片圆角/间距/最小宽/指标条高/数据刷新。 */
  cardRadiusPx: number;
  cardGapPx: number;
  cardMinWidthPx: number;
  metricBarHeightPx: number;
  /** Doraemon 定制：延迟/丢包柱子桶数（默认 20，小视图上限 16、mini 上限 12 保 7px）。 */
  pingBarBucketCount: number;
  dataRefreshSec: number;
  surfaceOpacity: number;
  /** Doraemon 定制：总览卡玻璃不透明度（默认 30）。 */
  overviewOpacity: number;
  /** Doraemon 定制：玻璃模糊 px（默认 20）。 */
  glassBlur: number;
}

export const DEFAULT_THEME_SETTINGS: ResolvedThemeSettings = {
  defaultAppearance: "system",
  desktopNodeViewMode: "large",
  mobileNodeViewMode: "compact",
  enableAdminButton: true,
  enableAnimations: true,
  enableIconAnimations: true,
  enableDataAnimations: true,
  showPingChart: true,
  showHomeOverview: true,
  showWorldMap: true,
  showGroupTabs: true,
  showRegionBar: true,
  showCardGroup: true,
  homeGroupOrder: [],
  listDefaultColumns: [...DEFAULT_LIST_COLUMNS],
  enableHomeSort: false,
  homeSortField: "default",
  homeSortDirection: HOME_SORT_NATURAL_DIRECTION.default,
  // Doraemon 定制：离线默认留在原位置，不再恒定置底；可在设置里改置顶/置底。
  offlineNodePosition: "original",
  // 默认关闭:它会改变访客看到的节点顺序,与 enableHomeSort 一样交由站长显式开启。
  enableAttentionSort: false,
  // 默认关闭:开启后首页会额外批量拉一次 24 小时指标(全站一次请求,节点多时载荷不小),
  // 由站长权衡后再开。
  showNodeHistory: false,
  // 默认开启：它展示的是访客自己的 IP，不涉及站点数据；站长若不希望页面向第三方
  // 接口发请求，可在设置里关掉。
  showVisitorInfoDesktop: true,
  showVisitorInfoMobile: true,
  // Doraemon 定制：访客按钮默认开启，站长可在设置里单独关掉按钮与访客卡。
  showVisitorButton: true,
  attentionThresholds: DEFAULT_ATTENTION_THRESHOLDS,
  compactShowTrafficTotal: true,
  compactShowBilling: true,
  compactShowUptime: true,
  showConnections: true,
  // Doraemon 定制：三网胶囊默认大卡/小视图/mini 显示、列表隐藏（列表太花）。
  showPingTaskTabsLarge: true,
  showPingTaskTabsCompact: true,
  showPingTaskTabsMini: true,
  showPingTaskTabsList: false,
  showSpeedBlock: true,
  showTrafficBlock: true,
  showBillingBlock: true,
  detailChartUnit: "bytes",
  detailNetworkUnit: "mbs",
  detailSplitLayout: true,
  detailShowStatus: true,
  detailShowHardware: true,
  detailShowSystem: true,
  detailShowGpu: true,
  detailShowRealtimeNetwork: true,
  detailShowTodayTraffic: true,
  detailShowTotalTraffic: true,
  detailShowConnections: true,
  detailShowLoad: true,
  detailShowLoadChart: true,
  detailShowIp: true,
  detailShowPrice: true,
  maskPriceIp: false,
  hiddenNodes: [],
  homepagePingTaskIds: [],
  // Doraemon 定制：标题栏/标签页默认值保持现状（头像开 30px、口号开、版本号显示）。
  // v1.0.4 头像默认改主题自带 64px webp（1.7KB，随主题包本地加载），
  // 不再走 29KB 的 /favicon.ico 回源隧道，标题栏头像不再慢半拍。
  showBrandAvatar: true,
  brandAvatarUrl: "/images/brand-avatar.webp",
  brandAvatarSize: 30,
  showBrandSlogan: true,
  brandSlogan: "我们的口号是：努力薅免费🐔，尽量不花钱。",
  brandSloganShort: "努力薅免费🐔",
  brandSloganFontSize: 14,
  showBrandVersion: true,
  tabTitle: "",
  tabFaviconUrl: "/favicon.ico",
  latencyBarStops: DEFAULT_LATENCY_BAR_STOPS.map((stop) => ({ ...stop })),
  lossBarStops: DEFAULT_LOSS_BAR_STOPS.map((stop) => ({ ...stop })),
  timeoutBarColor: DEFAULT_TIMEOUT_BAR_COLOR,
  metricBarRedThresholdPct: DEFAULT_METRIC_BAR_RED_THRESHOLD_PCT,
  offlineCard: { ...DEFAULT_OFFLINE_CARD },
  overviewCards: {
    time: { ...DEFAULT_OVERVIEW_CARDS.time },
    online: { ...DEFAULT_OVERVIEW_CARDS.online },
    bandwidth: { ...DEFAULT_OVERVIEW_CARDS.bandwidth },
    traffic: { ...DEFAULT_OVERVIEW_CARDS.traffic },
    trafficUp: { ...DEFAULT_OVERVIEW_CARDS.trafficUp },
    trafficDown: { ...DEFAULT_OVERVIEW_CARDS.trafficDown },
    expiring: { ...DEFAULT_OVERVIEW_CARDS.expiring },
    freeNodes: { ...DEFAULT_OVERVIEW_CARDS.freeNodes },
    paidNodes: { ...DEFAULT_OVERVIEW_CARDS.paidNodes },
    offline: { ...DEFAULT_OVERVIEW_CARDS.offline },
    regions: { ...DEFAULT_OVERVIEW_CARDS.regions },
    groups: { ...DEFAULT_OVERVIEW_CARDS.groups },
    connections: { ...DEFAULT_OVERVIEW_CARDS.connections },
    avgCpu: { ...DEFAULT_OVERVIEW_CARDS.avgCpu },
    avgRam: { ...DEFAULT_OVERVIEW_CARDS.avgRam },
    avgDisk: { ...DEFAULT_OVERVIEW_CARDS.avgDisk },
    totalRam: { ...DEFAULT_OVERVIEW_CARDS.totalRam },
    totalDisk: { ...DEFAULT_OVERVIEW_CARDS.totalDisk },
    bandwidthUp: { ...DEFAULT_OVERVIEW_CARDS.bandwidthUp },
    bandwidthDown: { ...DEFAULT_OVERVIEW_CARDS.bandwidthDown },
  },
  overviewValueColor: "",
  overviewOnlineValueColor: "#147b44",
  enableBackgroundImage: true,
  // Doraemon 定制 v1.0.23：浅色粉云图改名 bg-light-pink.webp 防浏览器缓存旧同名图
  // （v1.0.17 等高线曾占 bg-light.webp，强刷不清）。
  // Doraemon 定制 v1.0.27：深色换纯色星空 bg-dark-starry.webp（深蓝底稀疏星点，
  // 无树影不花），改名防缓存旧 bg-dark.webp 树影图；旧默认自动迁移，自定义保留。
  // 纯色蓝灰渐变+极淡点阵纹理作无图（清空/关闭/加载失败）回退，自定义仍优先。
  backgroundImage: "/images/bg-light-pink.webp|/images/bg-dark-starry.webp",
  backgroundImageMobile: "",
  backgroundAlignment: DEFAULT_BACKGROUND_ALIGNMENT,
  backgroundColorLight: "#e8edf4",
  backgroundColorDark: "#15161a",
  metricLabelColorLight: "#3f3f46",
  metricLabelColorDark: "#e2e8f0",
  metricValueColorLight: "#18181b",
  metricValueColorDark: "#ffffff",
  fontScalePct: 100,
  cardRadiusPx: 14,
  cardGapPx: 16,
  cardMinWidthPx: 360,
  metricBarHeightPx: 8,
  pingBarBucketCount: 20,
  dataRefreshSec: 300,
  surfaceOpacity: DEFAULT_SURFACE_OPACITY,
  overviewOpacity: DEFAULT_OVERVIEW_OPACITY,
  glassBlur: DEFAULT_GLASS_BLUR,
};

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

function normalizeAppearance(
  value: unknown,
  fallback: Appearance = DEFAULT_THEME_SETTINGS.defaultAppearance,
): Appearance {
  return isAppearance(value) ? value : fallback;
}

export function isNodeViewMode(value: unknown): value is NodeViewMode {
  return value === "large" || value === "compact" || value === "mini" || value === "list";
}

function normalizeNodeViewMode(
  value: unknown,
  fallback: NodeViewMode,
): NodeViewMode {
  if (isNodeViewMode(value)) return value;
  // 未知旧字符串统一落到小卡，避免升级后出现无选中项。
  return typeof value === "string" && value.length > 0 ? "compact" : fallback;
}

// Doraemon 定制：手机四档都能选（含列表），移动端配置存 list 直接生效。
function normalizeMobileNodeViewMode(
  value: unknown,
  fallback: NodeViewMode,
): NodeViewMode {
  return normalizeNodeViewMode(value, fallback);
}

function enabledUnlessFalse(value: unknown) {
  return value !== false;
}

// Doraemon 定制：三网胶囊四视图合一设置项解析 + 旧开关迁移。
// 面板 managed 配置不支持一个设置项里嵌四个子开关，所以四视图收进一个
// 文本项 showPingTaskTabsViews：填要显示的视图（large,compact,mini,list），
// 默认大卡/小视图/mini 显示、列表隐藏；留空=四视图都不显示。
// 也认中文名（大卡/小视图/mini/列表）与中文逗号/顿号/空格/换行分隔，写错不崩。
// 迁移：新项缺失时沿用旧四开关/旧总开关的解析；新项是后端填入的默认值
// 且旧四开关偏离默认（用户改过）时以旧四开关为准，避免升级丢设置；
// 用户在新版保存后旧键不再下发，新项直接生效。
const PING_TASK_TABS_VIEWS_DEFAULT = "large,compact,mini";
const PING_TASK_TABS_VIEW_ALIASES: Record<string, string> = {
  large: "large",
  compact: "compact",
  mini: "mini",
  list: "list",
  大卡: "large",
  小视图: "compact",
  小卡: "compact",
  列表: "list",
};

function parsePingTaskTabsViews(value: string) {
  const views = new Set(
    value
      .split(/[,，、\s]+/)
      .map((token) => PING_TASK_TABS_VIEW_ALIASES[token.trim().toLowerCase()])
      .filter(Boolean),
  );
  return {
    showPingTaskTabsLarge: views.has("large"),
    showPingTaskTabsCompact: views.has("compact"),
    showPingTaskTabsMini: views.has("mini"),
    showPingTaskTabsList: views.has("list"),
  };
}

function resolvePingTaskTabs(settings: (ThemeSettings & Record<string, unknown>) | null | undefined) {
  const large = settings?.showPingTaskTabsLarge;
  const compact = settings?.showPingTaskTabsCompact;
  const mini = settings?.showPingTaskTabsMini;
  const list = settings?.showPingTaskTabsList;
  const oldAllDefault =
    enabledUnlessFalse(large) && enabledUnlessFalse(compact) && enabledUnlessFalse(mini) && list !== true;
  const views = settings?.showPingTaskTabsViews;
  if (typeof views === "string" && !(views.trim() === PING_TASK_TABS_VIEWS_DEFAULT && !oldAllDefault)) {
    return parsePingTaskTabsViews(views);
  }
  // 旧总开关迁移：旧关 + 四开关仍是后端填入的默认值（开/开/开/关）= 四视图全关。
  if (settings?.showPingTaskTabs === false && oldAllDefault) {
    return {
      showPingTaskTabsLarge: false,
      showPingTaskTabsCompact: false,
      showPingTaskTabsMini: false,
      showPingTaskTabsList: false,
    };
  }
  return {
    showPingTaskTabsLarge: enabledUnlessFalse(large),
    showPingTaskTabsCompact: enabledUnlessFalse(compact),
    showPingTaskTabsMini: enabledUnlessFalse(mini),
    // 列表默认关：仅显式 true 才显示。
    showPingTaskTabsList: list === true,
  };
}

// Doraemon 定制：标题栏/标签页文本设置。口号类允许清空（清空=不显示该段），
// 非字符串（设置缺失）才回落默认值；URL 类清空回落默认地址，避免破图。
function normalizeBrandText(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function normalizeBrandUrl(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;
}

// Doraemon 定制 v1.0.4：头像旧默认 /favicon.ico（29KB、回源慢）自动迁移到
// 主题自带小图；用户填的其他自定义地址原样保留，留空也走小图。
function normalizeBrandAvatarUrl(value: unknown): string {
  const url = normalizeBrandUrl(value, DEFAULT_THEME_SETTINGS.brandAvatarUrl);
  return url === "/favicon.ico" ? DEFAULT_THEME_SETTINGS.brandAvatarUrl : url;
}

// Doraemon 定制 v1.0.4：背景旧默认（外链接口/仓库 raw 大图）自动迁移到
// 主题自带同源小图；用户填的其他自定义背景原样保留、优先。
const LEGACY_BACKGROUND_VALUES = new Set([
  "https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/light.webp|https://raw.githubusercontent.com/jyucoeng/Komari-Theme-LuminaCustom-Doraemon/main/assets/bg/dark.jpg",
  // v1.0.21：v1.0.18–1.0.20 旧默认（浅色无图|深色旧图）迁移回粉云浅色+深色星空。
  "|/images/bg-dark.webp",
  // v1.0.23：旧默认整组（桌面/移动都可能已保存此值）迁移到改名后的粉云图，
  // 避开浏览器对旧同名路径的缓存；移动端按下方规则迁移为留空沿用桌面端。
  "/images/bg-light.webp|/images/bg-dark.webp",
  // v1.0.27：v1.0.23–1.0.26 旧默认整组迁移到深色纯色星空，移动端迁移为留空沿用桌面。
  "/images/bg-light-pink.webp|/images/bg-dark.webp",
]);

// Doraemon 定制 v1.0.23/v1.0.27：任一段单独是旧同名路径时只换该段
// （如旧浅色|自定义深色、自定义浅色|旧深色、只填旧图一张），另一段自定义原样保留。
function migrateLegacyBackgroundSegments(url: string): string {
  return url
    .split("|")
    .map((part) => {
      const trimmed = part.trim();
      if (trimmed === "/images/bg-light.webp") return "/images/bg-light-pink.webp";
      if (trimmed === "/images/bg-dark.webp") return "/images/bg-dark-starry.webp";
      return part;
    })
    .join("|");
}

// Doraemon 定制 v1.0.10：第三方 php 随机图旧值按路径特征识别迁移，
// 代码不保留其完整地址；浅|深两段任一段命中即整组换本地图。
function isLegacyRandomBackground(url: string): boolean {
  const parts = url.split("|").map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 && parts.some((part) => /\/acg\/[^/?#]+\.php(?:[?#].*)?$/i.test(part));
}

function normalizeBackgroundSetting(value: unknown, isMobile: boolean): string {
  // 设置缺失（未到/旧配置无此键）走默认本地图；显式留空 = 不显示，保留。
  if (value == null) return isMobile ? "" : DEFAULT_THEME_SETTINGS.backgroundImage;
  const url = normalizeBackgroundUrl(value);
  if (isLegacyRandomBackground(url)) return DEFAULT_THEME_SETTINGS.backgroundImage;
  if (!LEGACY_BACKGROUND_VALUES.has(url)) return migrateLegacyBackgroundSegments(url);
  // 移动端旧值迁移为留空，沿用桌面端本地图，不重复下载。
  return isMobile ? "" : DEFAULT_THEME_SETTINGS.backgroundImage;
}

// 像素类设置夹到合理范围，非法值回落默认。
function normalizeBrandPx(value: unknown, fallback: number, min: number, max: number): number {
  // 留空（空字符串）回落默认，不能让 Number("")===0 把数值压到下限。
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function normalizePingTaskIds(value: unknown): number[] {
  let entries: unknown = value;
  if (typeof value === "string") {
    try {
      entries = JSON.parse(value);
    } catch {
      entries = value.split(/[\s,，;；]+/);
    }
  }
  if (!Array.isArray(entries)) return [];

  return Array.from(
    new Set(
      entries
        .map((entry) => (typeof entry === "number" ? entry : Number(entry)))
        .filter((entry) => Number.isSafeInteger(entry) && entry > 0),
    ),
  );
}

function normalizeDetailChartUnit(value: unknown): DetailChartUnit {
  return value === "percent" ? "percent" : "bytes";
}

function normalizeDetailNetworkUnit(value: unknown): DetailNetworkUnit {
  // 旧版 "auto" 与未知值统一落到 MB/s（字节族自适应）。
  return value === "mbps" ? "mbps" : "mbs";
}

// 管理员默认排序:字段非法回落 default;方向非法时回落该字段的自然方向(文本升、数值降)。
function normalizeHomeSortDefault(
  field: unknown,
  direction: unknown,
): { homeSortField: HomeSortField; homeSortDirection: HomeSortDirection } {
  const homeSortField = isHomeSortField(field) ? field : "default";
  return {
    homeSortField,
    homeSortDirection: isHomeSortDirection(direction)
      ? direction
      : HOME_SORT_NATURAL_DIRECTION[homeSortField],
  };
}

function hasOwn(settings: object | null | undefined, key: string): boolean {
  return Boolean(settings) && Object.prototype.hasOwnProperty.call(settings, key);
}

const ATTENTION_FLAT_KEYS = [
  "attentionCpuPct",
  "attentionMemoryPct",
  "attentionDiskPct",
  "attentionLossPct",
  "attentionTrafficRemainPct",
  "attentionExpireDays",
] as const;

/**
 * 官方 managed 将 attentionThresholds 扁平为 6 个 number 键。旧嵌套对象存在时优先，
 * 避免被 Komari 自动合并进公开配置的 manifest 默认值遮蔽；首次官方保存移除旧键后切到扁平值。
 */
export function resolveAttentionThresholds(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): AttentionThresholds {
  const legacy = settings?.attentionThresholds;
  if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
    return normalizeAttentionThresholds(legacy as Record<string, unknown>);
  }

  const hasFlat = ATTENTION_FLAT_KEYS.some((key) => hasOwn(settings, key));
  if (!hasFlat) return normalizeAttentionThresholds({});
  return normalizeAttentionThresholds({
    cpuPct: settings?.attentionCpuPct,
    memoryPct: settings?.attentionMemoryPct,
    diskPct: settings?.attentionDiskPct,
    lossPct: settings?.attentionLossPct,
    trafficRemainPct: settings?.attentionTrafficRemainPct,
    expireDays: settings?.attentionExpireDays,
  });
}

// Doraemon 定制：颜色设置接受 #rrggbb / rrggbb，非法/缺失回落默认。
function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return match ? `#${match[1].toLowerCase()}` : fallback;
}

// Doraemon 定制 v1.0.10：延迟/丢包色标颜色共用一套（latencyBarStop{1..7}Color），
// 丢包只留阈值（lossBarStop{1..7}Percent），设置少 7 项。
// 旧值迁移：延迟颜色是默认、旧丢包颜色改过时，以旧丢包颜色为共用色（两边一起变），
// 自己调过的颜色不丢；两边都改过时以延迟为准。旧版 5 色标丢包默认签名整组
// 迁移到新 7 色标默认，不把旧默认色带进共用色。
const LEGACY_LOSS_BAR_STOPS: readonly LossBarStop[] = [
  { percent: 0, color: "#2da17f" },
  { percent: 5, color: "#ade256" },
  { percent: 8, color: "#f2ce3d" },
  { percent: 10, color: "#ed5d77" },
  { percent: 30, color: "#e60012" },
];

function resolveBarStops(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): { latencyBarStops: LatencyBarStop[]; lossBarStops: LossBarStop[] } {
  const lossRaw = DEFAULT_LOSS_BAR_STOPS.map((_, index) => ({
    percent: settings?.[`lossBarStop${index + 1}Percent`] as number | string | undefined,
    color: settings?.[`lossBarStop${index + 1}Color`] as string | undefined,
  }));
  const matchesStop = (
    item: { percent?: number | string; color?: string },
    stop: LossBarStop,
  ) =>
    Number(item.percent) === stop.percent &&
    typeof item.color === "string" &&
    item.color.trim().toLowerCase().replace(/^#?/, "#") === stop.color;
  const isLegacyLossDefault =
    LEGACY_LOSS_BAR_STOPS.every((stop, index) => matchesStop(lossRaw[index], stop)) &&
    lossRaw.slice(LEGACY_LOSS_BAR_STOPS.length).every((item, index) => {
      const fallback = DEFAULT_LOSS_BAR_STOPS[LEGACY_LOSS_BAR_STOPS.length + index];
      return (
        (item.percent == null || item.percent === "") &&
          (item.color == null || item.color === "")
        ? true
        : matchesStop(item, fallback)
      );
    });
  const sharedColors = DEFAULT_LATENCY_BAR_STOPS.map((fallback, index) => {
    const latencyColor = normalizeHexColor(
      settings?.[`latencyBarStop${index + 1}Color`],
      "",
    );
    const lossColor = isLegacyLossDefault
      ? ""
      : normalizeHexColor(lossRaw[index]?.color, "");
    if (latencyColor && latencyColor !== fallback.color) return latencyColor;
    if (lossColor && lossColor !== fallback.color) return lossColor;
    return latencyColor || lossColor || fallback.color;
  });
  // 旧默认延迟阈值已回填进面板配置时整组迁移到新默认：
  // v1.0.49 前 50/100/150/175/200/240/400（颜色不参与签名，自己调过
  // 的颜色迁移后仍保留，sharedColors 已处理）；v1.0.57 的
  // 50/100/150/200/340/450/650 须阈值与颜色都恰为旧默认才迁移
  // （v1.0.58 新分档）。改过任意一项的不命中签名，自定义原样保留。
  const LEGACY_LATENCY_STOP_MS = [50, 100, 150, 175, 200, 240, 400];
  const V1057_LATENCY_STOP_MS = [50, 100, 150, 200, 340, 450, 650];
  const savedLatencyMs = DEFAULT_LATENCY_BAR_STOPS.map(
    (_, index) => settings?.[`latencyBarStop${index + 1}Ms`],
  );
  const isLegacyLatencyDefault =
    savedLatencyMs.every(
      (value, index) => Number(value) === LEGACY_LATENCY_STOP_MS[index],
    ) ||
    (savedLatencyMs.every(
      (value, index) => Number(value) === V1057_LATENCY_STOP_MS[index],
    ) &&
      DEFAULT_LATENCY_BAR_STOPS.every(
        (fallback, index) =>
          normalizeHexColor(
            settings?.[`latencyBarStop${index + 1}Color`],
            "",
          ) === fallback.color,
      ));
  return {
    latencyBarStops: normalizeLatencyBarStops(
      DEFAULT_LATENCY_BAR_STOPS.map((fallback, index) => ({
        ms: isLegacyLatencyDefault
          ? fallback.ms
          : (savedLatencyMs[index] as number | undefined),
        color: sharedColors[index],
      })),
    ),
    lossBarStops: normalizeLossBarStops(
      isLegacyLossDefault
        ? sharedColors.map((color) => ({ color }))
        : lossRaw.map((item, index) => ({
            percent: item.percent,
            color: sharedColors[index],
          })),
    ),
  };
}

// 离线卡片设置同样扁平为 offline* 键；数值夹范围、颜色非法回落默认，
// 大字文字允许清空（清空 = 不显示大字），非字符串才回落默认。
function resolveOfflineCard(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): OfflineCardSettings {
  const d = DEFAULT_OFFLINE_CARD;
  // Doraemon 定制：旧默认已保存进面板配置时迁移到新默认（88% + 模糊 10px），
  // 包括最早的白 + ≤20%、灰蓝 45% + 模糊 6px、灰蓝 72% + 模糊 10px；自己改过的不受影响。
  const savedLightColor = normalizeHexColor(settings?.offlineMaskLightColor, d.maskLightColor);
  const savedLightOpacity = normalizeBrandPx(settings?.offlineMaskLightOpacity, d.maskLightOpacity, 0, 100);
  // 旧模糊值只用于认旧默认签名（蒙版模糊已跟随玻璃模糊，不再单独配置）。
  const savedLightBlur = normalizeBrandPx(settings?.offlineMaskLightBlur, 10, 0, 40);
  const legacyLightMask =
    (savedLightColor === "#ffffff" && savedLightOpacity <= 20) ||
    (savedLightColor === "#cbd5e1" && savedLightOpacity === 45 && savedLightBlur === 6) ||
    (savedLightColor === "#cbd5e1" && savedLightOpacity === 72 && savedLightBlur === 10);
  return {
    text: normalizeBrandText(settings?.offlineText, d.text),
    textColor: normalizeHexColor(settings?.offlineTextColor, d.textColor),
    textSize: normalizeBrandPx(settings?.offlineTextSize, d.textSize, 12, 64),
    showSince: enabledUnlessFalse(settings?.offlineShowSince),
    maskLightColor: legacyLightMask
      ? d.maskLightColor
      : normalizeHexColor(settings?.offlineMaskLightColor, d.maskLightColor),
    maskLightOpacity: legacyLightMask
      ? d.maskLightOpacity
      : normalizeBrandPx(settings?.offlineMaskLightOpacity, d.maskLightOpacity, 0, 100),
    maskDarkColor: normalizeHexColor(settings?.offlineMaskDarkColor, d.maskDarkColor),
    // 深色旧默认 55% / 75% 已保存时迁移到更实的 88%；自己改过的其它值保留。
    maskDarkOpacity: [55, 75].includes(
      normalizeBrandPx(settings?.offlineMaskDarkOpacity, d.maskDarkOpacity, 0, 100),
    )
      ? d.maskDarkOpacity
      : normalizeBrandPx(settings?.offlineMaskDarkOpacity, d.maskDarkOpacity, 0, 100),
  };
}

// Doraemon 定制 v1.0.10：总览九卡瘦身。每卡只留显隐开关（overview*Show）；
// 顺序合并成一个排序文本框 overviewCardOrder（填卡片键名，逗号分隔，
// 也认中文标题，漏填的卡按默认顺序补在后面）；数值颜色合并成一个
// overviewValueColor；标题不再单独配置，但旧 overview*Title 自定义标题
// 仍读取保留。旧值迁移：新顺序框缺失/是默认值且旧 overview*Order 偏离
// 默认时按旧顺序排。旧 overview*Color 单卡颜色不再迁移成九卡共用色：
// 实时带宽的橙色只属于带宽卡（图标橙色、数字随速率变色），其余卡恢复
// 主题文字色；v1.0.10 已把带宽橙 #f97316 迁进共用色并保存过的配置，
// 该值视为迁移签名、按留空处理，避免九卡全橙。
export const OVERVIEW_CARD_ORDER_DEFAULT =
  "time,online,bandwidth,traffic,trafficUp,trafficDown,expiring,freeNodes,paidNodes";
const OVERVIEW_CARD_PREFIXES: Record<OverviewCardKey, string> = {
  time: "overviewTime",
  online: "overviewOnline",
  bandwidth: "overviewBandwidth",
  traffic: "overviewTraffic",
  trafficUp: "overviewTrafficUp",
  trafficDown: "overviewTrafficDown",
  expiring: "overviewExpiring",
  freeNodes: "overviewFreeNodes",
  paidNodes: "overviewPaidNodes",
  offline: "overviewOffline",
  regions: "overviewRegions",
  groups: "overviewGroups",
  connections: "overviewConnections",
  avgCpu: "overviewAvgCpu",
  avgRam: "overviewAvgRam",
  avgDisk: "overviewAvgDisk",
  totalRam: "overviewTotalRam",
  totalDisk: "overviewTotalDisk",
  bandwidthUp: "overviewBandwidthUp",
  bandwidthDown: "overviewBandwidthDown",
};
const OVERVIEW_CARD_KEYS = Object.keys(OVERVIEW_CARD_PREFIXES) as OverviewCardKey[];
const OVERVIEW_CARD_ALIASES: Record<string, OverviewCardKey> = {
  ...Object.fromEntries(OVERVIEW_CARD_KEYS.map((key) => [key.toLowerCase(), key])),
  当前时间: "time",
  在线节点: "online",
  实时带宽: "bandwidth",
  累计流量: "traffic",
  上传流量: "trafficUp",
  下载流量: "trafficDown",
  临期节点: "expiring",
  免费节点: "freeNodes",
  付费节点: "paidNodes",
  离线节点: "offline",
  地区数: "regions",
  分组数: "groups",
  总连接: "connections",
  平均cpu: "avgCpu",
  平均内存: "avgRam",
  平均硬盘: "avgDisk",
  总内存: "totalRam",
  总硬盘: "totalDisk",
  实时上传: "bandwidthUp",
  实时下载: "bandwidthDown",
};

function parseOverviewCardOrder(value: string): OverviewCardKey[] {
  const seen = new Set<OverviewCardKey>();
  for (const token of value.split(/[,，、\s]+/)) {
    const key = OVERVIEW_CARD_ALIASES[token.trim().toLowerCase()];
    if (key) seen.add(key);
  }
  // 漏填/写错的卡按默认顺序补在后面，九张一张不少。
  for (const key of OVERVIEW_CARD_KEYS) seen.add(key);
  return [...seen];
}

function resolveOverviewCards(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): { overviewCards: Record<OverviewCardKey, OverviewCardSettings>; overviewValueColor: string; overviewOnlineValueColor: string } {
  const result = {} as Record<OverviewCardKey, OverviewCardSettings>;
  const legacyOrders = {} as Record<OverviewCardKey, number>;
  const legacyColors = {} as Record<OverviewCardKey, string>;
  for (const key of OVERVIEW_CARD_KEYS) {
    const prefix = OVERVIEW_CARD_PREFIXES[key];
    const d = DEFAULT_OVERVIEW_CARDS[key];
    result[key] = {
      show: typeof settings?.[`${prefix}Show`] === "boolean" ? (settings[`${prefix}Show`] as boolean) : d.show,
      // 旧自定义标题保留；新版设置里不再有标题项，留空/缺失回落默认标题。
      title: normalizeBrandUrl(settings?.[`${prefix}Title`], d.title),
      order: d.order,
    };
    // 旧顺序允许 0（排第一），排序后重新编号 1–9。
    legacyOrders[key] = normalizeBrandPx(settings?.[`${prefix}Order`], d.order, 0, 99);
    legacyColors[key] = normalizeHexColor(settings?.[`${prefix}Color`], "");
  }
  // Doraemon 定制：旧版第三行是总连接(7)/临期(8)/免费(9)，已保存配置里
  // 临期顺序 8、免费顺序 9，且后端会把新付费卡字段默认值（显示/顺序 9/
  // 标题付费节点）填进配置。认这个旧默认签名，把临期/免费前移一位、
  // 付费卡补到顺序 9，凑满 9 张；新版里明确改过顺序/关掉付费卡
  // （付费字段非全默认）不命中签名，用户设置被尊重。
  const isLegacyThirdRow =
    settings != null &&
    settings.overviewExpiringOrder === 8 &&
    settings.overviewFreeNodesOrder === 9 &&
    result.paidNodes.show === true &&
    legacyOrders.paidNodes === 9 &&
    result.paidNodes.title === "付费节点" &&
    legacyColors.paidNodes === "";
  if (isLegacyThirdRow) {
    legacyOrders.expiring = 7;
    legacyOrders.freeNodes = 8;
    legacyOrders.paidNodes = 9;
    result.paidNodes = { ...DEFAULT_OVERVIEW_CARDS.paidNodes };
    // v1.0.50 候选池复用了旧「总连接」键名：旧配置里残留的开启值是当年
    // 第三行卡的遗留，不是用户新打开候选卡，迁移时关掉保持九卡不变。
    result.connections = { ...result.connections, show: false };
    // 候选卡不参与旧顺序迁移，一律排在默认九卡之后。
    for (const key of OVERVIEW_CARD_KEYS) {
      if (DEFAULT_OVERVIEW_CARDS[key].order > 9) legacyOrders[key] = DEFAULT_OVERVIEW_CARDS[key].order;
    }
  }
  const orderText = settings?.overviewCardOrder;
  const legacyDeviates = OVERVIEW_CARD_KEYS.some(
    (key) => legacyOrders[key] !== DEFAULT_OVERVIEW_CARDS[key].order,
  );
  let orderedKeys: OverviewCardKey[];
  if (
    typeof orderText === "string" &&
    orderText.trim() !== "" &&
    !(orderText.trim() === OVERVIEW_CARD_ORDER_DEFAULT && legacyDeviates)
  ) {
    orderedKeys = parseOverviewCardOrder(orderText);
  } else if (legacyDeviates) {
    orderedKeys = [...OVERVIEW_CARD_KEYS].sort(
      (a, b) => legacyOrders[a] - legacyOrders[b] || DEFAULT_OVERVIEW_CARDS[a].order - DEFAULT_OVERVIEW_CARDS[b].order,
    );
  } else {
    orderedKeys = [...OVERVIEW_CARD_KEYS];
  }
  orderedKeys.forEach((key, index) => {
    result[key] = { ...result[key], order: index + 1 };
  });
  // Doraemon 定制 v1.0.12：共用色只认用户在新设置里明确填的值；
  // 旧单卡颜色（尤其带宽橙）不迁移，#f97316 是 v1.0.10 迁移签名按留空。
  const sharedColor = normalizeHexColor(settings?.overviewValueColor, "");
  const overviewValueColor = sharedColor === "#f97316" ? "" : sharedColor;
  // v1.0.71：在线节点数字颜色可调，空/非法回填默认深绿；绑 online 卡 key，排序变化跟着卡走。
  const overviewOnlineValueColor = normalizeHexColor(
    settings?.overviewOnlineValueColor,
    DEFAULT_THEME_SETTINGS.overviewOnlineValueColor,
  );
  return { overviewCards: result, overviewValueColor, overviewOnlineValueColor };
}

// Doraemon 定制 v1.0.10：界面/数据动效合并为一个开关 enableAnimations。
// 迁移：新项缺失时旧双开关任一关 = 动效关；新项是后端填入的默认值（开）
// 且旧双开关有改动时以旧值为准，避免升级丢设置。
function resolveAnimations(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): boolean {
  const legacyOff =
    settings?.enableIconAnimations === false || settings?.enableDataAnimations === false;
  const value = settings?.enableAnimations;
  if (typeof value === "boolean" && !(value === true && legacyOff)) return value;
  return !legacyOff;
}

export function normalizeThemeSettings(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): ResolvedThemeSettings {
  return {
    defaultAppearance: normalizeAppearance(settings?.defaultAppearance),
    desktopNodeViewMode: normalizeNodeViewMode(
      settings?.desktopNodeViewMode,
      DEFAULT_THEME_SETTINGS.desktopNodeViewMode,
    ),
    mobileNodeViewMode: normalizeMobileNodeViewMode(
      settings?.mobileNodeViewMode,
      DEFAULT_THEME_SETTINGS.mobileNodeViewMode,
    ),
    enableAdminButton: enabledUnlessFalse(settings?.enableAdminButton),
    // 动效合并开关同时驱动界面/数据两类动效（旧双开关迁移见 resolveAnimations）。
    enableAnimations: resolveAnimations(settings),
    enableIconAnimations: resolveAnimations(settings),
    enableDataAnimations: resolveAnimations(settings),
    showPingChart: enabledUnlessFalse(settings?.showPingChart),
    showHomeOverview: enabledUnlessFalse(settings?.showHomeOverview),
    showWorldMap: enabledUnlessFalse(settings?.showWorldMap),
    showGroupTabs: enabledUnlessFalse(settings?.showGroupTabs),
    showRegionBar: enabledUnlessFalse(settings?.showRegionBar),
    showCardGroup: enabledUnlessFalse(settings?.showCardGroup),
    homeGroupOrder: normalizeHomeGroupOrder(settings?.homeGroupOrder),
    listDefaultColumns: normalizeListColumns(
      settings?.listDefaultColumns,
      DEFAULT_THEME_SETTINGS.listDefaultColumns,
    ),
    // 默认关闭(需手动开启):与参考站点默认一致,访客端排序由站长显式开启。
    enableHomeSort: settings?.enableHomeSort === true,
    ...normalizeHomeSortDefault(settings?.homeSortField, settings?.homeSortDirection),
    // 离线位置非法/缺失回落默认原位置。
    offlineNodePosition: isOfflineNodePosition(settings?.offlineNodePosition)
      ? settings.offlineNodePosition
      : DEFAULT_THEME_SETTINGS.offlineNodePosition,
    enableAttentionSort: settings?.enableAttentionSort === true,
    showNodeHistory: settings?.showNodeHistory === true,
    // Doraemon 定制：旧版单一信息条开关迁移为电脑/手机两项；新键显式值优先，
    // 未填新键时沿用旧开关（旧版关掉则两端都关），都没有则默认开。
    showVisitorInfoDesktop: enabledUnlessFalse(
      settings?.showVisitorInfoDesktop ?? settings?.showVisitorInfo,
    ),
    showVisitorInfoMobile: enabledUnlessFalse(
      settings?.showVisitorInfoMobile ?? settings?.showVisitorInfo,
    ),
    showVisitorButton: enabledUnlessFalse(settings?.showVisitorButton),
    attentionThresholds: resolveAttentionThresholds(settings),
    compactShowTrafficTotal: enabledUnlessFalse(settings?.compactShowTrafficTotal),
    compactShowBilling: enabledUnlessFalse(settings?.compactShowBilling),
    compactShowUptime: enabledUnlessFalse(settings?.compactShowUptime),
    // 默认开启:与参考站点默认一致;未上报连接数的节点会显示为 0,站长可手动关闭。
    showConnections: enabledUnlessFalse(settings?.showConnections),
    // Doraemon 定制：三网胶囊四视图合一设置项（旧开关迁移见 resolvePingTaskTabs）。
    ...resolvePingTaskTabs(settings),
    // Doraemon 定制：网速/流量/到期三块默认显示，仅显式 false 隐藏对应块。
    showSpeedBlock: enabledUnlessFalse(settings?.showSpeedBlock),
    showTrafficBlock: enabledUnlessFalse(settings?.showTrafficBlock),
    showBillingBlock: enabledUnlessFalse(settings?.showBillingBlock),
    detailChartUnit: normalizeDetailChartUnit(settings?.detailChartUnit),
    detailNetworkUnit: normalizeDetailNetworkUnit(settings?.detailNetworkUnit),
    detailSplitLayout: enabledUnlessFalse(settings?.detailSplitLayout),
    // Doraemon 定制：详情页各块默认显示，仅显式 false 隐藏对应块。
    detailShowStatus: enabledUnlessFalse(settings?.detailShowStatus),
    detailShowHardware: enabledUnlessFalse(settings?.detailShowHardware),
    detailShowSystem: enabledUnlessFalse(settings?.detailShowSystem),
    detailShowGpu: enabledUnlessFalse(settings?.detailShowGpu),
    detailShowRealtimeNetwork: enabledUnlessFalse(settings?.detailShowRealtimeNetwork),
    detailShowTodayTraffic: enabledUnlessFalse(settings?.detailShowTodayTraffic),
    detailShowTotalTraffic: enabledUnlessFalse(settings?.detailShowTotalTraffic),
    detailShowConnections: enabledUnlessFalse(settings?.detailShowConnections),
    detailShowLoad: enabledUnlessFalse(settings?.detailShowLoad),
    detailShowLoadChart: enabledUnlessFalse(settings?.detailShowLoadChart),
    detailShowIp: enabledUnlessFalse(settings?.detailShowIp),
    // Doraemon 定制：详情页价格行默认显示，仅显式 false 隐藏；空值回退默认开。
    detailShowPrice: enabledUnlessFalse(settings?.detailShowPrice),
    maskPriceIp: settings?.maskPriceIp === true,
    hiddenNodes: normalizeNodeIdentityList([
      ...normalizeNodeIdentityList(settings?.hiddenNodes),
      ...normalizeNodeIdentityList(settings?.hiddenNodeIds),
    ]),
    homepagePingTaskIds: normalizePingTaskIds(settings?.homepagePingTasks),
    // Doraemon 定制：标题栏/标签页设置，缺失时用默认值（保持现状）。
    showBrandAvatar: enabledUnlessFalse(settings?.showBrandAvatar),
    brandAvatarUrl: normalizeBrandAvatarUrl(settings?.brandAvatarUrl),
    brandAvatarSize: normalizeBrandPx(
      settings?.brandAvatarSize,
      DEFAULT_THEME_SETTINGS.brandAvatarSize,
      12,
      64,
    ),
    showBrandSlogan: enabledUnlessFalse(settings?.showBrandSlogan),
    // 旧默认半角冒号口号已保存时迁移到全角标点新默认，自定义口号原样保留。
    brandSlogan:
      normalizeBrandText(settings?.brandSlogan, DEFAULT_THEME_SETTINGS.brandSlogan) ===
      "我们的口号是:努力薅免费🐔，尽量不花钱。"
        ? DEFAULT_THEME_SETTINGS.brandSlogan
        : normalizeBrandText(settings?.brandSlogan, DEFAULT_THEME_SETTINGS.brandSlogan),
    brandSloganShort: normalizeBrandText(
      settings?.brandSloganShort,
      DEFAULT_THEME_SETTINGS.brandSloganShort,
    ),
    brandSloganFontSize: normalizeBrandPx(
      settings?.brandSloganFontSize,
      DEFAULT_THEME_SETTINGS.brandSloganFontSize,
      10,
      24,
    ),
    showBrandVersion: enabledUnlessFalse(settings?.showBrandVersion),
    tabTitle: normalizeBrandText(settings?.tabTitle, DEFAULT_THEME_SETTINGS.tabTitle).trim(),
    tabFaviconUrl: normalizeBrandUrl(
      settings?.tabFaviconUrl,
      DEFAULT_THEME_SETTINGS.tabFaviconUrl,
    ),
    // 延迟/丢包色标颜色共用一套（旧丢包颜色迁移见 resolveBarStops）。
    ...resolveBarStops(settings),
    // 纯超时柱颜色：留空/非法回落默认深红（旧配置无此键同样生效）。
    timeoutBarColor: normalizeTimeoutBarColor(settings?.timeoutBarColor),
    // 指标变红阈值：留空/非法回落默认 90，夹到 1–100（旧配置无此键同样生效）。
    metricBarRedThresholdPct: normalizeMetricBarRedThresholdPct(
      settings?.metricBarRedThresholdPct,
    ),
    offlineCard: resolveOfflineCard(settings),
    ...resolveOverviewCards(settings),
    // 默认开:让已配置背景图的存量站点升级后行为不变;关闭 = 保留 URL 但不加载背景图。
    enableBackgroundImage: enabledUnlessFalse(settings?.enableBackgroundImage),
    backgroundImage: normalizeBackgroundSetting(settings?.backgroundImage, false),
    backgroundImageMobile: normalizeBackgroundSetting(settings?.backgroundImageMobile, true),
    backgroundAlignment: normalizeBackgroundAlignment(settings?.backgroundAlignment),
    backgroundColorLight: normalizeHexColor(settings?.backgroundColorLight, DEFAULT_THEME_SETTINGS.backgroundColorLight),
    backgroundColorDark: normalizeHexColor(settings?.backgroundColorDark, DEFAULT_THEME_SETTINGS.backgroundColorDark),
    metricLabelColorLight: normalizeHexColor(settings?.metricLabelColorLight, DEFAULT_THEME_SETTINGS.metricLabelColorLight),
    metricLabelColorDark: normalizeHexColor(settings?.metricLabelColorDark, DEFAULT_THEME_SETTINGS.metricLabelColorDark),
    metricValueColorLight: normalizeHexColor(settings?.metricValueColorLight, DEFAULT_THEME_SETTINGS.metricValueColorLight),
    metricValueColorDark: normalizeHexColor(settings?.metricValueColorDark, DEFAULT_THEME_SETTINGS.metricValueColorDark),
    fontScalePct: normalizeBrandPx(settings?.fontScalePct, DEFAULT_THEME_SETTINGS.fontScalePct, 80, 130),
    cardRadiusPx: normalizeBrandPx(settings?.cardRadiusPx, DEFAULT_THEME_SETTINGS.cardRadiusPx, 0, 32),
    cardGapPx: normalizeBrandPx(settings?.cardGapPx, DEFAULT_THEME_SETTINGS.cardGapPx, 0, 40),
    cardMinWidthPx: normalizeBrandPx(settings?.cardMinWidthPx, DEFAULT_THEME_SETTINGS.cardMinWidthPx, 280, 520),
    metricBarHeightPx: normalizeBrandPx(settings?.metricBarHeightPx, DEFAULT_THEME_SETTINGS.metricBarHeightPx, 4, 16),
    // 柱子桶数：留空/非法回落默认 20，夹到 8–40（旧配置无此键同样生效）。
    pingBarBucketCount: normalizeBrandPx(settings?.pingBarBucketCount, DEFAULT_THEME_SETTINGS.pingBarBucketCount, 8, 40),
    dataRefreshSec: normalizeBrandPx(settings?.dataRefreshSec, DEFAULT_THEME_SETTINGS.dataRefreshSec, 30, 3600),
    // Doraemon 定制：旧默认/面板手动值 100（近实色）自动迁移到极通透默认 35；用户改过其它值保留。
    surfaceOpacity:
      normalizeSurfaceOpacity(settings?.surfaceOpacity) === 100
        ? DEFAULT_SURFACE_OPACITY
        : normalizeSurfaceOpacity(settings?.surfaceOpacity),
    // 旧默认总览 42 / 模糊 16 已保存时迁移到极通透默认 30 / 20，改过其它值保留。
    overviewOpacity:
      normalizeOverviewOpacity(settings?.overviewOpacity) === 42
        ? DEFAULT_OVERVIEW_OPACITY
        : normalizeOverviewOpacity(settings?.overviewOpacity),
    glassBlur:
      normalizeGlassBlur(settings?.glassBlur) === 16
        ? DEFAULT_GLASS_BLUR
        : normalizeGlassBlur(settings?.glassBlur),
  };
}
