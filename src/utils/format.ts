const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;
const TRAFFIC_RATE_THRESHOLDS: Array<{ unit: Exclude<TrafficRateUnit, "bps">; divisor: number }> = [
  { unit: "Tbps", divisor: 1_000_000_000_000 },
  { unit: "Gbps", divisor: 1_000_000_000 },
  { unit: "Mbps", divisor: 1_000_000 },
  { unit: "Kbps", divisor: 1_000 },
];
export const LONG_TERM_EXPIRE_DAYS = 36500;

type ExpireTone = "ok" | "warn" | "critical" | "long" | "none";
type TrafficRateUnit = "bps" | "Kbps" | "Mbps" | "Gbps" | "Tbps";

export interface TrafficRateDisplay {
  value: string;
  unit: TrafficRateUnit;
}

export function trimFixed(value: number, digits: number): string {
  if (!Number.isFinite(value)) return "0";
  return value
    .toFixed(digits)
    .replace(/\.0+$/, "")
    .replace(/(\.\d*?[1-9])0+$/, "$1");
}

// Doraemon 定制 v1.0.60：所有数值整数不带小数点
// （350 ms、0%、100%、5 GB、0 KB/s），非整数保留 2 位（184.50 ms、1.64%）。
// 按四舍五入后的显示值判定：350.004→350，350.006→350.01，99.996→100。
// 全站数值显示统一走这里（字节/速率/百分比/延迟/丢包等）。
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "--";
  const rounded = Number(value.toFixed(2));
  return Number.isInteger(rounded) ? String(rounded) : value.toFixed(2);
}

export function joinDisplayParts(parts: Array<string | null | undefined>) {
  return parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

// Doraemon 定制：字节量整数去小数点、非整数 2 位（5 GB、751.80 GB、1.47 TB）。
export function formatBytes(n: number | undefined | null): string {
  if (!n || n < 0 || !Number.isFinite(n)) return "0 B";
  let idx = 0;
  let v = n;
  while (v >= 1024 && idx < UNITS.length - 1) {
    v /= 1024;
    idx += 1;
  }
  // 四舍五入到 2 位后正好进位（如 1023.999 KB → 1024.00 KB）时升一档，
  // 显示成 1.00 MB，不留四位整数。
  if (idx < UNITS.length - 1 && Number(v.toFixed(2)) >= 1024) {
    v /= 1024;
    idx += 1;
  }
  return `${formatNumber(v)} ${UNITS[idx]}`;
}

// v1.0.5：内存/硬盘无数据（总量 0，离线/未上报）显示「--」，不显示 0 B/0 B。
export function formatCapacityPair(
  used: number | undefined | null,
  total: number | undefined | null,
): string {
  if (!total || total <= 0 || !Number.isFinite(total)) return "--";
  return `${formatBytes(used)} / ${formatBytes(total)}`;
}

function formatRateValue(value: number): string {
  // Doraemon 定制：比特速率整数去小数点、非整数 2 位。
  return formatNumber(value);
}

export function formatTrafficRate(bytesPerSec: number | undefined | null): TrafficRateDisplay {
  if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) {
    return {
      value: "0",
      unit: "bps",
    };
  }

  const bitsPerSec = bytesPerSec * 8;
  for (const { unit, divisor } of TRAFFIC_RATE_THRESHOLDS) {
    if (bitsPerSec >= divisor) {
      return {
        value: formatRateValue(bitsPerSec / divisor),
        unit,
      };
    }
  }

  return {
    value: formatNumber(bitsPerSec),
    unit: "bps",
  };
}

export function formatTrafficRateLabel(bytesPerSec: number | undefined | null): string {
  const rate = formatTrafficRate(bytesPerSec);
  return `${rate.value} ${rate.unit}`;
}

export interface ByteRateDisplay {
  value: string;
  unit: string;
}

// 按字节算的速率(KB/s · MB/s · GB/s · TB/s)——和 formatBytes 同一套 1024 进制,只是加了 "/s" 后缀。
// 用在传输速度按字节比按比特更自然的地方(如首页实时带宽和节点卡速度),而不是 bps/Kbps/Mbps。
export function formatByteRate(bytesPerSec: number | undefined | null): ByteRateDisplay {
  const [value, unit = "B"] = formatBytes(bytesPerSec).split(" ");
  return { value, unit: `${unit}/s` };
}

export function formatByteRateLabel(bytesPerSec: number | undefined | null): string {
  const { value, unit } = formatByteRate(bytesPerSec);
  return `${value} ${unit}`;
}

// Doraemon 定制：总览专用别名，与全站 formatBytes 同口径（整数去小数点）；
// 保留独立名字方便总览处一眼看出统一口径。
export function formatOverviewBytes(n: number | undefined | null): string {
  return formatBytes(n);
}

export function formatOverviewByteRate(
  bytesPerSec: number | undefined | null,
): ByteRateDisplay {
  const [value, unit = "B"] = formatOverviewBytes(bytesPerSec).split(" ");
  return { value, unit: `${unit}/s` };
}

export function formatOverviewByteRateLabel(
  bytesPerSec: number | undefined | null,
): string {
  const { value, unit } = formatOverviewByteRate(bytesPerSec);
  return `${value} ${unit}`;
}

export function formatUptimeDays(seconds: number): { value: string; unit: string } {
  if (!Number.isFinite(seconds) || seconds <= 0) return { value: "—", unit: "" };
  const days = seconds / 86400;
  if (days >= 1) return { value: Math.floor(days).toString(), unit: "天" };
  const hours = seconds / 3600;
  if (hours >= 1) return { value: Math.floor(hours).toString(), unit: "小时" };
  const minutes = seconds / 60;
  return { value: Math.floor(minutes).toString(), unit: "分钟" };
}

// Doraemon 定制：详情页运行时长写全天/时/分（如「158天 3小时 20分钟」），
// 首页徽章仍用上面的 formatUptimeDays 只显示天数，避免徽章被撑长。
export function formatUptimeDetailed(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const totalMinutes = Math.floor(seconds / 60);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}天 ${hours}小时 ${minutes}分钟`;
  if (hours > 0) return `${hours}小时 ${minutes}分钟`;
  return `${minutes}分钟`;
}

// 将 `expired_at` 解析为毫秒；空值、Go 零时和 0/-1 哨兵均表示无到期。
export function resolveExpireTimestamp(
  iso: string | number | null | undefined,
): number | null {
  if (iso == null) return null;
  const raw = String(iso).trim();
  if (raw === "") return null;
  if (/^-?\d+$/.test(raw)) {
    const n = Number(raw);
    if (n <= 0) return null; // 0 / -1 "无到期" 哨兵值
    return n < 1e12 ? n * 1000 : n; // unix 秒 vs. 毫秒
  }
  const ts = Date.parse(raw);
  if (Number.isNaN(ts) || ts <= 0) return null; // 无法解析或 Go 零时
  return ts;
}

export function getExpireDaysRemaining(
  iso: string | number | null | undefined,
  now = Date.now(),
): number | null {
  const ts = resolveExpireTimestamp(iso);
  if (ts == null || !Number.isFinite(now)) return null;
  return Math.floor((ts - now) / 86400000);
}

function resolveExpireTone(days: number | null | undefined): ExpireTone {
  if (days == null || !Number.isFinite(days)) return "none";
  if (days > LONG_TERM_EXPIRE_DAYS) return "long";
  if (days > 30) return "ok";
  if (days > 7) return "warn";
  return "critical";
}

export function formatExpireDays(
  iso: string | null | undefined,
  now = Date.now(),
): { value: string; unit: string; tone: ExpireTone; title: string } {
  const days = getExpireDaysRemaining(iso, now);
  const tone = resolveExpireTone(days);
  // Doraemon 定制 v1.0.61：到期块悬停显示到期日期 + 具体剩余天数
  // （卡面「6年17天」这类折算写法看不出总天数）。边界与卡面口径一致。
  const ts = resolveExpireTimestamp(iso);
  const dateText =
    ts == null
      ? null
      : `${new Date(ts).getFullYear()}-${String(new Date(ts).getMonth() + 1).padStart(2, "0")}-${String(new Date(ts).getDate()).padStart(2, "0")}`;
  const title =
    days == null || dateText == null
      ? "无到期日"
      : days > 0
        ? `到期 ${dateText} · 剩余 ${days} 天`
        : days === 0
          ? `到期 ${dateText} · 今天到期`
          : `到期 ${dateText} · 已过期 ${-days} 天`;
  if (days == null) return { value: "—", unit: "", tone, title };
  // Doraemon 定制 v1.0.81：「长期」不显示 hover tips（2226 年这种日期无意义）。
  if (tone === "long") return { value: "长期", unit: "", tone, title: "" };
  // v1.0.5：超 365 天折算「X年Y天」，不再显示四位天数。
  if (days > 365) {
    const years = Math.floor(days / 365);
    const rest = days % 365;
    return rest > 0
      ? { value: `${years}年${rest}`, unit: "天", tone, title }
      : { value: `${years}`, unit: "年", tone, title };
  }
  if (tone === "ok" || tone === "warn") return { value: days.toString(), unit: "天", tone, title };
  if (days > 0) return { value: days.toString(), unit: "天", tone, title };
  if (days === 0) return { value: "今日", unit: "", tone, title };
  return { value: "已过期", unit: "", tone, title };
}

function inferPlainTagColor(label: string): string {
  const normalized = label.trim().toLowerCase();

  if (/(cn2gia|9929|cmin2)/i.test(normalized)) {
    return "blue";
  }

  if (/(163pp|163|4837|cmi)/i.test(normalized)) {
    return "green";
  }

  // Doraemon 定制：无显式颜色的标签默认天青色。
  return "cyan";
}

/** 把 `tag1<color>;tag2<color2>` 解析成 [{ label, color }]。 */
export function parseTags(raw: string | undefined | null): Array<{ label: string; color: string }> {
  if (!raw) return [];
  return raw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const m = item.match(/^(.*?)<([a-zA-Z]+)>$/);
      if (m) return { label: m[1].trim(), color: m[2].toLowerCase() };
      return { label: item, color: inferPlainTagColor(item) };
    });
}

/**
 * 将时间戳格式化为相对时间描述（如 "3 分钟前"、"2 小时前"）。
 * 用于离线节点卡片显示最后在线时间。
 */
export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffMs = now - timestamp;
  if (!Number.isFinite(diffMs) || diffMs < 0) return "刚刚";
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return "刚刚";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}
