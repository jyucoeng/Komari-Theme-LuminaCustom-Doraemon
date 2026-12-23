import type { CSSProperties } from "react";
import { useThemeSettings } from "@/hooks/useThemeSettings";

/**
 * Doraemon 定制（原自定义 Body 离线段 + 第 12–15 项原生搬入）：
 * 离线卡整块磨砂蒙版拉满整卡、与外框一样大，节点名称、分组胶囊、标签胶囊
 * 在蒙版上方清晰显示，其余胶囊（在线天数/IPv4/IPv6/价格）离线时直接
 * 不渲染、不占位，分组+标签自动顶到胶囊行首；
 * 中央红色粗体「已离线」
 * 加离线开始时间（北京时间带秒）。蒙版颜色跟日间/深夜走。
 * 大字文字/颜色/字号、是否显示时间、蒙版颜色/透明度/模糊/圆角/内缩
 * 均可在主题设置「离线卡片」分组改，默认值保持当前效果；
 * 这里把设置注入 CSS 变量，样式见 node-card.css 的 .offline-overlay。
 * pointer-events none，不挡点击。
 */

/** #rrggbb + 不透明度(%) → rgba()，供蒙版背景用。 */
function hexWithOpacity(hex: string, opacityPct: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacityPct / 100})`;
}

export function OfflineOverlay({ offlineSince }: { offlineSince: string | null }) {
  const { offlineCard: cfg } = useThemeSettings();
  const style = {
    "--offline-mask-bg": hexWithOpacity(cfg.maskLightColor, cfg.maskLightOpacity),
    "--offline-mask-bg-dark": hexWithOpacity(cfg.maskDarkColor, cfg.maskDarkOpacity),
    "--offline-mask-blur": `${cfg.maskLightBlur}px`,
    "--offline-mask-blur-dark": `${cfg.maskDarkBlur}px`,
    "--offline-mask-radius": `${cfg.maskRadius}px`,
    "--offline-mask-inset": `${cfg.maskInset}px`,
    "--offline-mask-top": `${cfg.maskTop}px`,
    "--offline-text-color": cfg.textColor,
    "--offline-text-size": `${cfg.textSize}px`,
  } as CSSProperties;
  return (
    <div className="offline-overlay" style={style} aria-hidden>
      {cfg.text !== "" && <div className="offline-overlay-text">{cfg.text}</div>}
      {cfg.showSince && offlineSince && (
        <div className="offline-overlay-since">{offlineSince}</div>
      )}
    </div>
  );
}

/** 解析后端时间字段（ISO 字符串/秒/毫秒）为毫秒时间戳，非法返回 0。 */
function parseTimeMs(raw: string | number | null | undefined): number {
  if (raw == null) return 0;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? (raw > 1e12 ? raw : raw * 1000) : 0;
  }
  const str = raw.trim();
  if (!str) return 0;
  const num = Number(str);
  if (Number.isFinite(num) && num > 0) return num > 1e12 ? num : num * 1000;
  const parsed = Date.parse(str);
  return Number.isNaN(parsed) || parsed <= 0 ? 0 : parsed;
}

/**
 * Doraemon 定制：离线时间兜底链——实时 updatedAt（最后上报）优先，
 * 从未上线节点（如 666）实时值为 0 时用节点 meta 的 updated_at，
 * 再不行用 created_at，保证大字下总有时间显示。
 */
export function resolveOfflineSince(
  metricsUpdatedAt: number,
  metaUpdatedAt?: string | number | null,
  metaCreatedAt?: string | number | null,
): string | null {
  const ts =
    (metricsUpdatedAt > 0 ? metricsUpdatedAt : 0) ||
    parseTimeMs(metaUpdatedAt) ||
    parseTimeMs(metaCreatedAt);
  return formatOfflineSince(ts);
}

/** 离线开始时间：北京时间（Asia/Shanghai）带秒，如 2026-12-22 13:27:56。 */
export function formatOfflineSince(updatedAt: number): string | null {
  if (!updatedAt || updatedAt <= 0) return null;
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(updatedAt));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}
