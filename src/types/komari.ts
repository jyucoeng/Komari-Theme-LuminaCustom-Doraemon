import { z } from "zod";

/** Schema 接受服务端发来的宽松/不完整数据,并填充合理默认值。 */

const looseString = z
  .union([z.string(), z.number(), z.boolean()])
  .transform((v) => String(v))
  .catch("");
const looseNumber = z
  .union([z.number(), z.string()])
  .transform((v) => (typeof v === "number" ? v : Number.parseFloat(v) || 0))
  .catch(0);
const looseBool = z
  .union([z.boolean(), z.number(), z.string()])
  .transform((v) => {
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;

    const normalized = v.trim().toLowerCase();
    if (normalized === "" || normalized === "0" || normalized === "false") {
      return false;
    }
    if (normalized === "1" || normalized === "true") {
      return true;
    }

    return Boolean(normalized);
  })
  .catch(false);

export const NodeInfoSchema = z
  .object({
    uuid: z.string(),
    name: looseString.default(""),
    group: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    region: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    hidden: looseBool.default(false),
    cpu_name: looseString.default(""),
    cpu_cores: looseNumber.default(0),
    arch: looseString.default(""),
    virtualization: looseString.default(""),
    os: looseString.default(""),
    kernel_version: looseString.default(""),
    gpu_name: looseString.default(""),
    mem_total: looseNumber.default(0),
    swap_total: looseNumber.default(0),
    disk_total: looseNumber.default(0),
    weight: looseNumber.default(0),
    price: looseNumber.default(0),
    billing_cycle: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    auto_renewal: looseBool.default(false),
    currency: looseString.default(""),
    expired_at: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    tags: looseString.default(""),
    public_remark: looseString.default(""),
    traffic_limit: looseNumber.default(0),
    traffic_limit_type: looseString.default(""),
    ipv4: looseString.default(""),
    ipv6: looseString.default(""),
    created_at: looseString.default(""),
    updated_at: looseString.default(""),
  })
  .passthrough();

export interface NodeInfo {
  uuid: string;
  name: string;
  group?: string | null;
  region?: string | null;
  hidden: boolean;
  cpu_name: string;
  cpu_cores: number;
  arch: string;
  virtualization: string;
  os: string;
  kernel_version: string;
  gpu_name: string;
  mem_total: number;
  swap_total: number;
  disk_total: number;
  weight: number;
  price: number;
  billing_cycle?: string | null;
  auto_renewal: boolean;
  currency: string;
  expired_at?: string | null;
  tags: string;
  public_remark: string;
  traffic_limit: number;
  traffic_limit_type: string;
  ipv4: string;
  ipv6: string;
  created_at: string;
  updated_at: string;
}

export interface GpuDevice {
  name: string;
  usage?: number;
  memoryUsed?: number;
  memoryTotal?: number;
  temperature?: number;
}

export interface GpuReport extends Omit<GpuDevice, "name"> {
  count?: number;
  devices?: GpuDevice[];
}

export interface NodeRealtime {
  cpu: { usage: number };
  gpu?: GpuReport;
  ram: { total: number; used: number };
  swap: { total: number; used: number };
  load: { load1: number; load5: number; load15: number };
  disk: { total: number; used: number };
  network: { up: number; down: number; totalUp: number; totalDown: number };
  connections: { tcp: number; udp: number };
  uptime: number;
  process: number;
  updated_at?: string | number;
  /** 后端 getNodesLatestStatus 内嵌的每任务实时 ping 统计。键为 taskId 字符串。
   *  avg/min/max 为后端缓存的最近 1 小时统计，旧后端可能不下发。 */
  ping?: Record<string, { latest: number; loss: number; avg?: number; min?: number; max?: number }>;
}

/**
 * 单个 Ping 任务的实时统计,来自 WS 内嵌帧(~2s 刷新)。
 * latest/loss 是瞬时值,avg/min/peak 是后端缓存的近 1 小时统计;字段缺失或无效时为 null。
 */
export interface PingRealtimeStats {
  latest: number | null;
  loss: number | null;
  avg: number | null;
  min: number | null;
  /** 近 1 小时最高延迟 (ms)。与图表量程 max 区分,故名 peak(与 PingOverviewItem 一致)。 */
  peak: number | null;
}

/** 展示用模型:扁平化的节点信息 + 实时指标 + 在线标志。 */
export interface NodeMetrics {
  online: boolean | null;
  cpuPct: number;
  ramUsed: number;
  ramTotal: number;
  ramPct: number;
  swapUsed: number;
  swapTotal: number;
  diskUsed: number;
  diskTotal: number;
  diskPct: number;
  netUp: number;
  netDown: number;
  trafficUp: number;
  trafficDown: number;
  uptime: number;
  load1: number;
  load5: number;
  load15: number;
  process: number;
  connectionsTcp: number;
  connectionsUdp: number;
  updatedAt: number;
  /**
   * 该节点绑定的每个首页 Ping 任务的实时统计，键为 taskId 字符串。
   * 后端 WS 帧本来就按任务下发全量 map，这里只留下主题设置里绑定了的任务（最多 3 个）；
   * 未绑定的节点为 null —— 站长没配置延迟检测，卡片就不该显示任何延迟数值。
   */
  pingStats: Record<string, PingRealtimeStats> | null;
  /** 原始 GPU 可用性与逐卡信息；缺失指标不等于 0。 */
  gpu?: GpuReport;
  /** GPU 使用率 (%)，无 GPU 或未上报时为 0。 */
  gpuPct: number;
  /** GPU 显存已用 (bytes)，无 GPU 或未上报时为 0。 */
  gpuMemUsed: number;
  /** GPU 显存总量 (bytes)，无 GPU 或未上报时为 0。 */
  gpuMemTotal: number;
  /** GPU 温度 (°C)，无 GPU 或未上报时为 0。 */
  gpuTemp: number;
}

export interface ThemeSettings {
  defaultAppearance?: "system" | "light" | "dark";
  desktopNodeViewMode?: "large" | "compact" | "mini" | "list";
  mobileNodeViewMode?: "large" | "compact" | "mini" | "list";
  enableAdminButton?: boolean;
  /** Doraemon 定制 v1.0.10：动效合并开关（界面+数据），默认开。 */
  enableAnimations?: boolean;
  /** 旧双动效开关，仅作合并开关迁移来源。 */
  enableIconAnimations?: boolean;
  enableDataAnimations?: boolean;
  showPingChart?: boolean;
  showHomeOverview?: boolean;
  /** Doraemon 定制：首页世界地图点亮卡，默认开。 */
  showWorldMap?: boolean;
  showGroupTabs?: boolean;
  showRegionBar?: boolean;
  showCardGroup?: boolean;
  /** 旧数组或官方 richtext 分隔文本。 */
  homeGroupOrder?: string[] | string;
  /** 列表视图默认展示列 ID（逗号或换行分隔，或数组）。 */
  listDefaultColumns?: string[] | string;
  enableHomeSort?: boolean;
  homeSortField?: string;
  homeSortDirection?: "asc" | "desc";
  /** Doraemon 定制：离线节点位置，默认 original（原位置）。 */
  offlineNodePosition?: "original" | "top" | "bottom";
  enableAttentionSort?: boolean;
  showNodeHistory?: boolean;
  /** 旧版底部访客信息条单一开关，仅作迁移兼容；新设置分电脑/手机两项。 */
  showVisitorInfo?: boolean;
  showVisitorInfoDesktop?: boolean;
  showVisitorInfoMobile?: boolean;
  /** Doraemon 定制：左侧「访客」按钮及访客卡显隐，默认开。 */
  showVisitorButton?: boolean;
  /** 旧嵌套对象；官方 managed 改存扁平 attention* 数字键。 */
  attentionThresholds?: {
    cpuPct?: number;
    memoryPct?: number;
    diskPct?: number;
    lossPct?: number;
    trafficRemainPct?: number;
    expireDays?: number;
  };
  attentionCpuPct?: number;
  attentionMemoryPct?: number;
  attentionDiskPct?: number;
  attentionLossPct?: number;
  attentionTrafficRemainPct?: number;
  attentionExpireDays?: number;
  compactShowTrafficTotal?: boolean;
  compactShowBilling?: boolean;
  compactShowUptime?: boolean;
  showConnections?: boolean;
  /** Doraemon 定制：三网胶囊旧总开关，仅作四视图开关的迁移来源。 */
  showPingTaskTabs?: boolean;
  /** Doraemon 定制：三网胶囊四视图合一设置项，填要显示的视图（large,compact,mini,list），默认大卡/小视图/mini。 */
  showPingTaskTabsViews?: string;
  /** Doraemon 定制：三网胶囊旧四开关，仅作合一设置项的迁移来源。 */
  showPingTaskTabsLarge?: boolean;
  showPingTaskTabsCompact?: boolean;
  showPingTaskTabsMini?: boolean;
  showPingTaskTabsList?: boolean;
  /** Doraemon 定制：大卡网速/流量/到期三块显隐，默认开。 */
  showSpeedBlock?: boolean;
  showTrafficBlock?: boolean;
  showBillingBlock?: boolean;
  detailChartUnit?: "percent" | "bytes";
  // 存储类型：旧配置可能存了已废弃的 "auto"，由 normalizeThemeSettings 归一化到 mbs。
  detailNetworkUnit?: "auto" | "mbs" | "mbps";
  detailSplitLayout?: boolean;
  /** Doraemon 定制：详情页各块显隐，默认开。 */
  detailShowStatus?: boolean;
  detailShowHardware?: boolean;
  detailShowSystem?: boolean;
  detailShowGpu?: boolean;
  detailShowRealtimeNetwork?: boolean;
  detailShowTodayTraffic?: boolean;
  detailShowTotalTraffic?: boolean;
  detailShowConnections?: boolean;
  detailShowLoad?: boolean;
  detailShowLoadChart?: boolean;
  /** Doraemon 定制：详情页 IP 显隐（仅登录态显示），默认开。 */
  detailShowIp?: boolean;
  /** Doraemon 定制：详情页价格行显隐，默认开；脱敏由 maskPriceIp 控制。 */
  detailShowPrice?: boolean;
  /** Doraemon 定制：价格/IP 打码，默认关；详情页页面开关可覆盖。 */
  maskPriceIp?: boolean;
  /** 旧版 richtext 配置，保留名称/UUID 分隔文本兼容。 */
  hiddenNodes?: string[] | string;
  /** Komari 1.4.3 nodes 选择器返回的节点 UUID。 */
  hiddenNodeIds?: string[] | string;
  /** Komari 1.4.3 pingtasks 选择器返回的 Ping 任务数字 ID。 */
  homepagePingTasks?: number[] | string;
  // Doraemon 定制：标题栏（头像/口号/版本号）与浏览器标签页（标题/favicon）可配置。
  showBrandAvatar?: boolean;
  brandAvatarUrl?: string;
  brandAvatarSize?: number;
  showBrandSlogan?: boolean;
  brandSlogan?: string;
  brandSloganShort?: string;
  brandSloganFontSize?: number;
  showBrandVersion?: boolean;
  /** 浏览器标签页标题，留空跟站点名。 */
  tabTitle?: string;
  tabFaviconUrl?: string;
  // Doraemon 定制：延迟柱子色标（7 组阈值 ms + 颜色）与离线卡片，扁平键。
  latencyBarStop1Ms?: number;
  latencyBarStop1Color?: string;
  latencyBarStop2Ms?: number;
  latencyBarStop2Color?: string;
  latencyBarStop3Ms?: number;
  latencyBarStop3Color?: string;
  latencyBarStop4Ms?: number;
  latencyBarStop4Color?: string;
  latencyBarStop5Ms?: number;
  latencyBarStop5Color?: string;
  latencyBarStop6Ms?: number;
  latencyBarStop6Color?: string;
  latencyBarStop7Ms?: number;
  latencyBarStop7Color?: string;
  /** 纯超时柱颜色（有样本全失败），默认深红 #991b1b。 */
  timeoutBarColor?: string;
  // Doraemon 定制：丢包柱子色标阈值（7 组 %），颜色与延迟色标共用一套；
  // 旧 lossBarStop*Color 仅作共用色迁移来源。阈值留空回落内置默认。
  lossBarStop1Percent?: number | string;
  lossBarStop1Color?: string;
  lossBarStop2Percent?: number | string;
  lossBarStop2Color?: string;
  lossBarStop3Percent?: number | string;
  lossBarStop3Color?: string;
  lossBarStop4Percent?: number | string;
  lossBarStop4Color?: string;
  lossBarStop5Percent?: number | string;
  lossBarStop5Color?: string;
  lossBarStop6Percent?: number | string;
  lossBarStop6Color?: string;
  lossBarStop7Percent?: number | string;
  lossBarStop7Color?: string;
  offlineText?: string;
  offlineTextColor?: string;
  offlineTextSize?: number;
  offlineShowSince?: boolean;
  offlineMaskLightColor?: string;
  offlineMaskLightOpacity?: number;
  offlineMaskDarkColor?: string;
  offlineMaskDarkOpacity?: number;
  /** 旧蒙版模糊/圆角/内缩键：圆角跟随卡片圆角、模糊跟随玻璃模糊，仅认旧默认签名。 */
  offlineMaskLightBlur?: number;
  offlineMaskDarkBlur?: number;
  offlineMaskRadius?: number;
  offlineMaskInset?: number;
  offlineMaskTop?: number;
  /** Doraemon 定制 v1.0.10：总览九卡顺序排序框（卡片键名逗号分隔）。 */
  overviewCardOrder?: string;
  /** Doraemon 定制 v1.0.10：总览九卡共用数值颜色，留空保持当前样子。 */
  overviewValueColor?: string;
  /** v1.0.71：在线节点卡数字颜色，默认深绿色 #147b44。 */
  overviewOnlineValueColor?: string;
  enableBackgroundImage?: boolean;
  backgroundImage?: string;
  backgroundImageMobile?: string;
  backgroundAlignment?: string;
  backgroundColorLight?: string;
  backgroundColorDark?: string;
  metricLabelColorLight?: string;
  metricLabelColorDark?: string;
  metricValueColorLight?: string;
  metricValueColorDark?: string;
  fontScalePct?: number;
  cardRadiusPx?: number;
  cardGapPx?: number;
  cardMinWidthPx?: number;
  metricBarHeightPx?: number;
  /** Doraemon 定制：延迟/丢包柱子桶数，默认 20（8–40）。 */
  pingBarBucketCount?: number;
  dataRefreshSec?: number;
  surfaceOpacity?: number;
  overviewOpacity?: number;
  glassBlur?: number;
  /** 旧嵌套对象；官方 managed 改存扁平 metricColor* 字符串键。 */
  metricColors?: Partial<
    Record<
      | "cpu"
      | "memory"
      | "disk"
      | "load"
      | "swap"
      | "speedIdle"
      | "speedLow"
      | "speedHigh"
      | "speedMax"
      | "trafficUp"
      | "trafficDown",
      string
    >
  >;
  metricColorCpu?: string;
  metricColorMemory?: string;
  metricColorDisk?: string;
  metricColorLoad?: string;
  metricColorSwap?: string;
  metricColorSpeedIdle?: string;
  metricColorSpeedLow?: string;
  metricColorSpeedHigh?: string;
  metricColorSpeedMax?: string;
  metricColorTrafficUp?: string;
  metricColorTrafficDown?: string;
  /** Doraemon 定制：指标进度条变红阈值（%），默认 90。 */
  metricBarRedThresholdPct?: number;
  darkDepth?: number;
}

export const PublicConfigSchema = z
  .object({
    sitename: z.string().default(""),
    description: z.string().default(""),
    theme: z.string().default(""),
    allow_cors: z.boolean().default(false),
    disable_password_login: z.boolean().default(false),
    oauth_enable: z.boolean().default(false),
    private_site: z.boolean().default(false),
    metric_retention_days: z.number().default(0),
    custom_head: z.string().default(""),
    custom_body: z.string().default(""),
    theme_settings: z.record(z.string(), z.unknown()).default({}),
  })
  .passthrough();

export interface PublicConfig {
  sitename: string;
  description: string;
  theme: string;
  allow_cors: boolean;
  disable_password_login: boolean;
  oauth_enable: boolean;
  private_site: boolean;
  metric_retention_days: number;
  custom_head: string;
  custom_body: string;
  theme_settings: ThemeSettings & Record<string, unknown>;
}

export const AdminClientSchema = z
  .object({
    uuid: z.string(),
    name: looseString.default(""),
    group: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    region: z.union([z.string(), z.number()]).nullish().transform((v) => (v == null ? "" : String(v))),
    weight: looseNumber.default(0),
  })
  .passthrough();

export interface AdminClient {
  uuid: string;
  name: string;
  group?: string | null;
  region?: string | null;
  weight: number;
}

export const MeSchema = z
  .object({
    logged_in: z.boolean().default(false),
    username: z.string().default(""),
    uuid: z.string().default(""),
  })
  .passthrough();

export interface Me {
  logged_in: boolean;
  username: string;
  uuid: string;
}

export const LoadRecordSchema = z
  .object({
    cpu: z.number().default(0),
    gpu: z.number().optional(),
    gpu_memory_used: z.number().optional(),
    gpu_memory_total: z.number().optional(),
    gpu_temperature: z.number().optional(),
    ram: z.number().default(0),
    ram_total: z.number().default(0),
    swap: z.number().default(0),
    swap_total: z.number().default(0),
    load: z.number().default(0),
    temp: z.number().default(0),
    disk: z.number().default(0),
    disk_total: z.number().default(0),
    net_in: z.number().default(0),
    net_out: z.number().default(0),
    net_total_up: z.number().default(0),
    net_total_down: z.number().default(0),
    process: z.number().default(0),
    connections: z.number().default(0),
    connections_udp: z.number().default(0),
    time: z.union([z.string(), z.number()]),
    client: z.string().default(""),
  })
  .passthrough();

export interface LoadRecord {
  cpu: number;
  gpu?: number;
  /** Metric API 的有效使用率样本；区别于旧记录接口的占位 gpu: 0。 */
  gpu_usage_reported?: boolean;
  gpu_memory_used?: number;
  gpu_memory_total?: number;
  gpu_temperature?: number;
  ram: number;
  ram_total: number;
  swap: number;
  swap_total: number;
  load: number;
  temp: number;
  disk: number;
  disk_total: number;
  net_in: number;
  net_out: number;
  net_total_up: number;
  net_total_down: number;
  process: number;
  connections: number;
  connections_udp: number;
  time: string | number;
  client: string;
}

export const PingRecordSchema = z
  .object({
    task_id: z.number(),
    time: z.union([z.string(), z.number()]),
    value: z.number(),
    client: z.string().default(""),
  })
  .passthrough();

export interface PingRecord {
  task_id: number;
  time: string | number;
  value: number;
  client: string;
  /** 聚合 metric 点覆盖的原始样本数；旧接口的原始记录没有此字段。 */
  count?: number;
  /** 聚合窗口的丢包百分比；旧接口由 value < 0 表示单次丢包。 */
  loss?: number | null;
}

export const PingTaskSchema = z
  .object({
    id: z.number(),
    interval: z.number().default(60),
    name: z.string().default(""),
    loss: z.number().default(0),
    clients: z.array(z.string()).default([]),
    type: z.string().default("icmp"),
    target: z.string().default(""),
    weight: z.number().default(0),
  })
  .passthrough();

export interface PingTask {
  id: number;
  interval: number;
  name: string;
  loss: number;
  clients: string[];
  type: string;
  target: string;
  weight: number;
}

export interface LoadRecordsResponse {
  count: number;
  records: LoadRecord[];
  rangeStartMs?: number;
  rangeEndMs?: number;
  intervalSeconds?: number;
}

export interface PingRecordsResponse {
  count: number;
  records: PingRecord[];
  tasks: PingTask[];
  /** 新 metric API 实际采用的聚合间隔，用于图表正确识别长区间连续点。 */
  intervalSeconds?: number;
  rangeStartMs?: number;
  rangeEndMs?: number;
  /** Metric API 返回的服务端区间统计；未请求统计时不存在。 */
  stats?: PingTaskStats[];
}

export interface PingTaskStats {
  client: string;
  taskId: number;
  name: string;
  type: string;
  interval: number;
  total: number;
  valid: number;
  loss: number;
  min: number | null;
  max: number | null;
  avg: number | null;
  latest: number | null;
  p50: number | null;
  p99: number | null;
  stddev: number | null;
  p99P50Ratio: number;
}

export interface PingOverviewItem {
  client: string;
  isAssigned: boolean;
  /** 数据来自哪个首页 Ping 任务；一个节点最多绑定 3 个任务，各自是一条独立序列。 */
  taskId?: number;
  /** 任务名称，用于首页卡片上的多任务标签（如“电信 / 联通 / 移动”）。 */
  taskName?: string;
  /** Doraemon 定制：任务类型（icmp/tcp），TCP 节点选任务时用。 */
  taskType?: string;
  /** Doraemon 定制：任务目标，识别运营商（gx-ct/cu/cm）时用。 */
  taskTarget?: string;
  lastValue: number | null;
  /** metric API 聚合桶的真实宽度；旧 records 接口没有该字段。 */
  metricIntervalMs?: number;
  samples: Array<{
    time: number;
    value: number;
    /** 聚合 metric 点覆盖的原始样本数。 */
    count?: number;
    /** 聚合窗口的丢包百分比。 */
    loss?: number | null;
  }>;
  max: number;
  loss: number | null;
  /** 实时通道下发的近 1 小时平均延迟 (ms)，仅首页卡片合并实时数据后存在。 */
  avg?: number | null;
  /** 实时通道下发的近 1 小时最低延迟 (ms)。 */
  min?: number | null;
  /** 实时通道下发的近 1 小时最高延迟 (ms)。与图表量程 max 区分，故名 peak。 */
  peak?: number | null;
}

export interface TrafficTrendSample {
  value: number;
  level: number;
  opacity: number;
}

export interface PingOverviewBucket {
  index: number;
  value: number | null;
  loss: number | null;
  total: number;
  lost: number;
  startAt: number | null;
  endAt: number | null;
}
