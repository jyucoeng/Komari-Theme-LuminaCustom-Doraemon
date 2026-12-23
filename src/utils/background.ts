import type { Appearance } from "@/utils/themeSettings";

export type ResolvedAppearance = Exclude<Appearance, "system">;

// Doraemon 定制 v1.0.10：背景对齐改下拉，存值用连字符（下拉选项逗号分隔，
// 值里不能带逗号）；旧 "cover,center" 逗号格式解析时兼容。
export const DEFAULT_BACKGROUND_ALIGNMENT = "cover-center";
// Doraemon 定制 v1.0.6：极通透玻璃——节点卡约 35% 白雾玻璃（用户选定预览 4 档）。
export const DEFAULT_SURFACE_OPACITY = 35;
// Doraemon 定制 v1.0.6：顶部总览卡更透，约 30%。
export const DEFAULT_OVERVIEW_OPACITY = 30;
// Doraemon 定制 v1.0.6：玻璃模糊默认 20px，饱和度在 CSS 里固定 180%。
export const DEFAULT_GLASS_BLUR = 20;

// 低于此不透明度时才叠加背景可读性遮罩。
export const SURFACE_SCRIM_THRESHOLD = 95;

const BACKGROUND_SIZE_VALUES = ["cover", "contain", "auto"] as const;
const BACKGROUND_POSITION_VALUES = ["top", "center", "bottom"] as const;

export type BackgroundSize = (typeof BACKGROUND_SIZE_VALUES)[number];
export type BackgroundPosition = (typeof BACKGROUND_POSITION_VALUES)[number];

const MAX_URL_LENGTH = 2048;

// 移除可能逃出 CSS url("…") 上下文的字符；空格需由 URL 自身编码。
const UNSAFE_URL_CHARS = new RegExp("[\\x00-\\x1f\\x7f\"'`()<>\\\\\\s]", "g");

function sanitizeUrlPart(part: string): string {
  return part.replace(UNSAFE_URL_CHARS, "").slice(0, MAX_URL_LENGTH);
}

/** 规范化 `lightUrl|darkUrl`，清理两段 URL 并折叠相同值。 */
export function normalizeBackgroundUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const parts = value.split("|").map((part) => sanitizeUrlPart(part.trim()));
  const light = parts[0] ?? "";
  const dark = parts[1] ?? "";
  if (dark && dark !== light) return `${light}|${dark}`;
  return light;
}

/** 从规范化的单 URL 或 `light|dark` 对中选择当前外观。 */
export function resolveBackgroundUrl(
  raw: string,
  appearance: ResolvedAppearance,
): string {
  if (!raw) return "";
  const parts = raw.split("|").map((part) => part.trim());
  if (parts.length >= 2) {
    return (appearance === "dark" ? parts[1] : parts[0]) ?? "";
  }
  return parts[0] ?? "";
}

export function parseBackgroundAlignment(value: unknown): {
  size: BackgroundSize;
  position: BackgroundPosition;
} {
  const fallback = { size: "cover" as BackgroundSize, position: "center" as BackgroundPosition };
  if (typeof value !== "string") return fallback;
  const [rawSize, rawPosition] = value.split(/[,\-]/).map((part) => part.trim().toLowerCase());
  const size = (BACKGROUND_SIZE_VALUES as readonly string[]).includes(rawSize)
    ? (rawSize as BackgroundSize)
    : fallback.size;
  const position = (BACKGROUND_POSITION_VALUES as readonly string[]).includes(rawPosition)
    ? (rawPosition as BackgroundPosition)
    : fallback.position;
  return { size, position };
}

export function normalizeBackgroundAlignment(value: unknown): string {
  const { size, position } = parseBackgroundAlignment(value);
  return `${size}-${position}`;
}

export function normalizeSurfaceOpacity(value: unknown): number {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseFloat(value)
        : Number.NaN;
  if (!Number.isFinite(num)) return DEFAULT_SURFACE_OPACITY;
  return Math.min(100, Math.max(0, Math.round(num)));
}

/** Doraemon 定制：总览卡不透明度（默认 30），留空/非法回落默认。 */
export function normalizeOverviewOpacity(value: unknown): number {
  const num =
    typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number.parseFloat(value) : Number.NaN;
  if (!Number.isFinite(num)) return DEFAULT_OVERVIEW_OPACITY;
  return Math.min(100, Math.max(0, Math.round(num)));
}

/** Doraemon 定制：玻璃模糊 px（默认 20，0–40），留空/非法回落默认。 */
export function normalizeGlassBlur(value: unknown): number {
  const num =
    typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number.parseFloat(value) : Number.NaN;
  if (!Number.isFinite(num)) return DEFAULT_GLASS_BLUR;
  return Math.min(40, Math.max(0, Math.round(num)));
}

/** 由卡片不透明度推导 0–16% 的背景遮罩；高于阈值时不绘制。 */
export function computeBackgroundScrim(opacity: unknown): number {
  const resolved = normalizeSurfaceOpacity(opacity);
  if (resolved >= SURFACE_SCRIM_THRESHOLD) return 0;
  const t = (SURFACE_SCRIM_THRESHOLD - resolved) / SURFACE_SCRIM_THRESHOLD; // 取值 0–1
  return Math.round(t * 16);
}

// Legacy key retained so existing users keep their saved background after the rename.
const BACKGROUND_CACHE_KEY = "komaritheme:bg";

interface BackgroundSettingsInput {
  enableBackgroundImage: boolean;
  backgroundImage: string;
  backgroundImageMobile: string;
  backgroundAlignment: string;
  surfaceOpacity: number;
  overviewOpacity?: number;
  glassBlur?: number;
}

/** 可直接写入 CSS 的首帧背景缓存。 */
interface BackgroundCache {
  v: 1;
  size: string;
  position: string;
  alpha: string;
  overviewAlpha?: string;
  blur?: string;
  scrim: string;
  lightDesktop: string;
  lightMobile: string;
  darkDesktop: string;
  darkMobile: string;
}

function toCssUrl(url: string): string {
  return url ? `url("${url}")` : "none";
}

export function buildBackgroundCache(settings: BackgroundSettingsInput): BackgroundCache | null {
  // 关闭时只停用背景，保留设置中的 URL 供下次启用。
  if (!settings.enableBackgroundImage) return null;
  const lightDesktop = resolveBackgroundUrl(settings.backgroundImage, "light");
  const darkDesktop = resolveBackgroundUrl(settings.backgroundImage, "dark");
  const lightMobile = resolveBackgroundUrl(settings.backgroundImageMobile, "light") || lightDesktop;
  const darkMobile = resolveBackgroundUrl(settings.backgroundImageMobile, "dark") || darkDesktop;
  if (!lightDesktop && !darkDesktop && !lightMobile && !darkMobile) return null;

  const { size, position } = parseBackgroundAlignment(settings.backgroundAlignment);
  const scrimPct = computeBackgroundScrim(settings.surfaceOpacity);
  return {
    v: 1,
    size,
    position,
    alpha: String(normalizeSurfaceOpacity(settings.surfaceOpacity)),
    overviewAlpha: String(normalizeOverviewOpacity(settings.overviewOpacity)),
    blur: String(normalizeGlassBlur(settings.glassBlur)),
    scrim:
      scrimPct > 0
        ? `color-mix(in srgb, var(--bg-0) ${scrimPct}%, transparent)`
        : "",
    lightDesktop: toCssUrl(lightDesktop),
    lightMobile: toCssUrl(lightMobile),
    darkDesktop: toCssUrl(darkDesktop),
    darkMobile: toCssUrl(darkMobile),
  };
}

const BACKGROUND_VAR_NAMES = [
  "--bg-image-desktop",
  "--bg-image-mobile",
  "--bg-size",
  "--bg-position",
  "--surface-alpha",
  "--glass-overview-alpha",
  "--glass-blur",
  "--bg-scrim",
] as const;

/** 将缓存写入 `<html>`，与 index.html 的首帧逻辑保持一致。 */
export function applyBackgroundCache(
  cache: BackgroundCache | null,
  appearance: ResolvedAppearance,
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!cache) {
    for (const name of BACKGROUND_VAR_NAMES) root.style.removeProperty(name);
    return;
  }
  const dark = appearance === "dark";
  const desktop = dark ? cache.darkDesktop : cache.lightDesktop;
  const mobile = (dark ? cache.darkMobile : cache.lightMobile) || desktop;
  root.style.setProperty("--bg-image-desktop", desktop);
  root.style.setProperty("--bg-image-mobile", mobile);
  root.style.setProperty("--bg-size", cache.size);
  root.style.setProperty("--bg-position", cache.position);
  root.style.setProperty("--surface-alpha", cache.alpha);
  // Doraemon 定制：总览卡不透明度与玻璃模糊同步到 CSS 变量，全局块状元素共用。
  root.style.setProperty("--glass-overview-alpha", cache.overviewAlpha ?? String(DEFAULT_OVERVIEW_OPACITY));
  root.style.setProperty("--glass-blur", `${cache.blur ?? DEFAULT_GLASS_BLUR}px`);
  if (cache.scrim) root.style.setProperty("--bg-scrim", cache.scrim);
  else root.style.removeProperty("--bg-scrim");
}

export function persistBackgroundCache(cache: BackgroundCache | null): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (cache) localStorage.setItem(BACKGROUND_CACHE_KEY, JSON.stringify(cache));
    else localStorage.removeItem(BACKGROUND_CACHE_KEY);
  } catch {
    // 大不了下次首屏背景没缓存而已,非致命。
  }
}
