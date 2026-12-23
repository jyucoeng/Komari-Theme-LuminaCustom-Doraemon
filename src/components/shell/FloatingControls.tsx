import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Grid3x3,
  LayoutGrid,
  List,
  Rows3,
  Settings,
  MorphIcon,
  iconData,
} from "@/components/ui/icons";
import { getNextAppearance, usePreferences } from "@/hooks/usePreferences";
import { useViewMode } from "@/hooks/useViewMode";
import { useNodeStoreStatus } from "@/hooks/useNode";
import { useAuth } from "@/hooks/useAuth";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import type { NodeViewMode } from "@/utils/themeSettings";
import { clsx } from "clsx";

// Doraemon 定制：视图单图标循环四档（大→小→迷你→列表），图标随当前视图变。
const VIEW_MODE_CYCLE: NodeViewMode[] = ["large", "compact", "mini", "list"];
const VIEW_MODE_META: Record<NodeViewMode, { icon: typeof LayoutGrid; label: string }> = {
  large: { icon: LayoutGrid, label: "大视图" },
  compact: { icon: Rows3, label: "小视图" },
  mini: { icon: Grid3x3, label: "迷你视图" },
  list: { icon: List, label: "列表视图" },
};

const APPEARANCE_META = {
  light: { icon: iconData.Sun, label: "浅色" },
  system: { icon: iconData.Monitor, label: "跟随系统" },
  dark: { icon: iconData.Moon, label: "深色" },
} as const;

export function FloatingControls({
  onExpandedChange,
}: {
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const { appearance, setAppearance } = usePreferences();
  const { mode, setMode } = useViewMode();
  const { data: me } = useAuth();
  const themeSettings = useThemeSettings();
  const { failureStreak } = useNodeStoreStatus();
  const [collapsed, setCollapsed] = useState(true);
  const settingsReady = themeSettings.isReady;
  const showAdmin = settingsReady && themeSettings.enableAdminButton;
  const showSyncWarning = failureStreak >= 2;
  const hiddenTabIndex = collapsed ? -1 : undefined;
  // Doraemon 定制：循环顺序在 usePreferences 统一定义（跟随系统→浅色→深色）。
  const nextAppearance = getNextAppearance(appearance);
  const appearanceMeta = APPEARANCE_META[appearance];
  useEffect(() => {
    onExpandedChange?.(false);
    return () => onExpandedChange?.(false);
  }, [onExpandedChange]);

  const toggleControls = () => {
    const nextCollapsed = !collapsed;
    setCollapsed(nextCollapsed);
    onExpandedChange?.(!nextCollapsed);
  };

  return (
    <div
      className={clsx(
        "floating-controls",
        collapsed && "is-collapsed",
        showSyncWarning && "has-warning",
      )}
    >
      <div className="floating-controls-inner">
        <div className="floating-controls-row">
          <div className="floating-controls-actions" aria-hidden={collapsed}>
            {settingsReady && (
              <>
                  <button
                    type="button"
                    onClick={() => setAppearance(nextAppearance)}
                    aria-label={`当前${appearanceMeta.label}，切换到${APPEARANCE_META[nextAppearance].label}`}
                    title={`外观：${appearanceMeta.label}；点击切换到${APPEARANCE_META[nextAppearance].label}`}
                    tabIndex={hiddenTabIndex}
                    className={clsx(
                      "control-button grid h-9 w-9 place-items-center",
                      appearance !== "system" && "control-toggle is-active",
                    )}
                  >
                    <MorphIcon icon={appearanceMeta.icon} size={16} spring="snappy" />
                  </button>
                {/* Doraemon 定制：视图用一个图标按钮循环切四档（大→小→迷你→列表），
                    图标随当前视图变，手机也能切到四档含列表；单按钮不挤工具栏。 */}
                {(() => {
                  const viewIndex = VIEW_MODE_CYCLE.indexOf(mode);
                  const nextMode =
                    VIEW_MODE_CYCLE[(viewIndex + 1) % VIEW_MODE_CYCLE.length];
                  const ViewIcon = VIEW_MODE_META[mode].icon;
                  return (
                    <button
                      type="button"
                      onClick={() => setMode(nextMode)}
                      aria-label={`当前${VIEW_MODE_META[mode].label}，切换到${VIEW_MODE_META[nextMode].label}`}
                      title={`视图：${VIEW_MODE_META[mode].label}；点击切换到${VIEW_MODE_META[nextMode].label}`}
                      tabIndex={hiddenTabIndex}
                      className="control-button grid h-9 w-9 place-items-center"
                    >
                      <ViewIcon size={16} />
                    </button>
                  );
                })()}
              </>
            )}
            {showAdmin && (
              <a
                href="/admin"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={me?.logged_in ? "在新标签页打开管理" : "在新标签页打开后台登录"}
                title={me?.logged_in ? "管理" : "后台登录"}
                tabIndex={hiddenTabIndex}
                className="control-button grid h-9 w-9 place-items-center"
              >
                <Settings size={16} />
              </a>
            )}
          </div>
          <button
            type="button"
            className="control-button floating-controls-trigger grid h-9 w-9 place-items-center"
            aria-label={
              showSyncWarning
                ? collapsed
                  ? "展开快捷按钮，整站实时通道异常"
                  : "收起快捷按钮，整站实时通道异常"
                : collapsed
                  ? "展开快捷按钮"
                  : "收起快捷按钮"
            }
            aria-expanded={!collapsed}
            onClick={toggleControls}
            title={
              showSyncWarning
                ? "整站实时通道异常，当前为缓存数据"
                : collapsed
                  ? "展开快捷按钮"
                  : "收起快捷按钮"
            }
          >
            <MorphIcon
              icon={collapsed ? iconData.ChevronLeft : iconData.ChevronRight}
              size={16}
              spring="snappy"
            />
            {showSyncWarning && collapsed && (
              <span className="floating-controls-warning-dot" aria-hidden />
            )}
          </button>
        </div>
        {showSyncWarning && !collapsed && (
          <div
            role="status"
            aria-live="polite"
            className="floating-controls-sync-warning pointer-events-none flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--status-offline)_32%,transparent)] bg-[color-mix(in_srgb,var(--surface-a)_90%,transparent)] px-3 py-1 text-[11px] font-medium text-[var(--status-offline)] shadow-[0_10px_25px_-18px_rgba(0,0,0,0.8)]"
          >
            <AlertTriangle size={12} aria-hidden />
            <span>整站实时通道异常，显示最近缓存（非单节点离线）</span>
          </div>
        )}
      </div>
    </div>
  );
}
