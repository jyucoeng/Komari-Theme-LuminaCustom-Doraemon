import { getExpireDaysRemaining } from "@/utils/format";
import { clamp, toHsl } from "@/utils/hsl";

const EXPIRE_FULL_DAYS = 180;

export function expireHeatColor(daysRemaining: number): string {
  // Doraemon 定制 v1.0.63：1 年以上深绿色档（181-365 天保持现有绿，
  // 长期节点同属此档）。深色模式变量稍亮，避免深绿糊在暗底上。
  if (daysRemaining > 365) {
    return "var(--expire-deep-green, hsl(148 72% 28%))";
  }

  if (daysRemaining <= 0) {
    return toHsl(6, 84, 45);
  }

  // Doraemon 定制 v1.0.62：1-3 天玫红色档（与延迟玫红 #f45b6b 同系），
  // 天数越少越深；4 天起回到红橙渐变，色相 355°→约 22° 跨红衔接不跳。
  if (daysRemaining <= 3) {
    const t = clamp((daysRemaining - 1) / 2, 0, 1);
    return toHsl(345 + 10 * t, 85, 48 + 6 * t);
  }

  if (daysRemaining <= 7) {
    const t = clamp(daysRemaining / 7, 0, 1);
    return toHsl(8 + 24 * t, 84 - 4 * t, 45 - 1 * t);
  }

  if (daysRemaining <= 30) {
    const t = clamp((daysRemaining - 7) / 23, 0, 1);
    return toHsl(32 + 18 * t, 80 - 4 * t, 44);
  }

  // Doraemon 定制 v1.0.69：到期颜色整体加深（所有档位统一降明度约 8，
  // 提高浅色背景对比，色相/分档不变）。31-180 天黄→绿段在此基础上
  // 中段再用 sin 曲线压低（峰值 -8，中点约 36），两端与 30 天黄
  // （44）、181 天绿（42）衔接不跳色；181-365 天同此绿。明度最低
  // 约 36，高饱和下深色背景仍可读；>365 深绿走分模式变量。
  const t = clamp((Math.min(daysRemaining, EXPIRE_FULL_DAYS) - 30) / (EXPIRE_FULL_DAYS - 30), 0, 1);
  return toHsl(50 + 94 * t, 76 - 10 * t, 46 - 4 * t - 8 * Math.sin(Math.PI * t));
}

export function getExpireTextColor(iso: string | null | undefined, now = Date.now()): string {
  const daysRemaining = getExpireDaysRemaining(iso, now);
  if (daysRemaining == null) return "var(--text-tertiary)";
  return expireHeatColor(daysRemaining);
}
