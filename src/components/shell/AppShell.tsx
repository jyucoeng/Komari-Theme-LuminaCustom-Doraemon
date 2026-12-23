import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Lock, LogIn, RefreshCw } from "@/components/ui/icons";
import { VisitorInfoPill } from "@/components/shell/VisitorInfoPill";
import { BackgroundLayer } from "./BackgroundLayer";
import { Spinner } from "@/components/ui/Spinner";
import { MotionSettingsProvider } from "@/components/ui/MotionSettings";
import { useAppearance } from "@/hooks/useAppearance";
import { useAuth } from "@/hooks/useAuth";
import { usePublicConfig } from "@/hooks/usePublicConfig";
import { useSiteMetadata } from "@/hooks/useSiteMetadata";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useMetricColorsSync } from "@/hooks/useMetricColors";
import { useVisitorTracking } from "@/hooks/useVisitorTracking";

export function AppShell() {
  useAppearance();
  useSiteMetadata();
  useMetricColorsSync();
  useVisitorTracking();
  const themeSettings = useThemeSettings();
  const { pathname, search } = useLocation();
  const publicConfig = usePublicConfig();
  const auth = useAuth();
  const normalizedPath = (pathname.replace(/\/+$/, "") || "/").toLowerCase();
  const isDataRoute =
    normalizedPath === "/" ||
    normalizedPath === "/traffic" ||
    normalizedPath === "/connections" ||
    normalizedPath.startsWith("/instance/");
  const isCheckingAccess =
    isDataRoute &&
    (publicConfig.isPending ||
      (publicConfig.data?.private_site === true && auth.isPending));
  const accessError = isDataRoute && publicConfig.isError && !publicConfig.data;
  const isPrivateVisitor =
    isDataRoute &&
    publicConfig.data?.private_site === true &&
    !auth.isPending &&
    auth.data?.logged_in !== true;
  const isCheckingShell = isCheckingAccess;
  // Doraemon 定制 v1.0.4：站名缓存到本地，配置未回时标题栏骨架先显示
  // 头像+站名，不等节点/配置数据整页才出标题（头像最后出现的问题）。
  useEffect(() => {
    const name = publicConfig.data?.sitename?.trim();
    if (name) {
      try {
        localStorage.setItem("komaritheme:sitename", name);
      } catch {}
    }
  }, [publicConfig.data?.sitename]);
  return (
    <div className="relative flex min-h-screen flex-col">
      <BackgroundLayer />
      <main className="app-main flex-1 px-3 pb-8 sm:px-5 md:px-6 lg:px-8">
        <MotionSettingsProvider
          iconAnimations={themeSettings.enableIconAnimations}
          dataAnimations={themeSettings.enableDataAnimations}
        >
          <div className="mx-auto w-full max-w-[1720px]">
            {isCheckingShell ? (
              normalizedPath === "/" ? (
                <BrandSkeleton settings={themeSettings} />
              ) : (
                <div className="flex min-h-[60vh] items-center justify-center">
                  <Spinner size={24} />
                </div>
              )
            ) : (
              // key 只由真实导航的 pathname/search 构成；权限/请求状态变化只替换内部内容，
              // 不会额外重挂 route wrapper，也不会把一次导航的进入动效重复播放。
              <div key={`${pathname}${search}`} className="route-content-enter">
                {accessError ? (
                  <AccessError onRetry={() => void publicConfig.refetch()} />
                ) : isPrivateVisitor ? (
                  <PrivateSiteGate />
                ) : (
                  <Outlet />
                )}
              </div>
            )}
          </div>
        </MotionSettingsProvider>
      </main>
      {/* 私有站点未通过校验、或壳层还在校验时不显示 —— 那时页面上还没有任何站点内容。 */}
      {!isCheckingShell && !accessError && !isPrivateVisitor && <VisitorInfoPill />}
    </div>
  );
}

// Doraemon 定制 v1.0.4：配置/节点数据未回时标题栏骨架先行——头像用
// 设置默认值（自带小图、已 preload）、站名用本地缓存，不等数据才渲染。
function BrandSkeleton({
  settings,
}: {
  settings: ReturnType<typeof useThemeSettings>;
}) {
  let siteName = "节点概览";
  try {
    siteName = localStorage.getItem("komaritheme:sitename")?.trim() || siteName;
  } catch {}
  return (
    <div className="home-dashboard relative pb-2" aria-busy="true" aria-label="正在加载">
      <header className="home-brand" aria-label="站点名称">
        {settings.showBrandAvatar && (
          <img
            className="home-brand-avatar"
            src={settings.brandAvatarUrl}
            alt=""
            aria-hidden
            loading="eager"
            fetchPriority="high"
            decoding="async"
            style={{ width: settings.brandAvatarSize, height: settings.brandAvatarSize }}
          />
        )}
        <h1 className="home-brand-title" title={siteName}>
          {siteName}
        </h1>
        {settings.showBrandSlogan && settings.brandSlogan !== "" && (
          <span
            className="home-brand-slogan home-brand-slogan-full"
            style={{ fontSize: settings.brandSloganFontSize }}
          >
            {settings.brandSlogan}
          </span>
        )}
      </header>
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size={24} />
      </div>
    </div>
  );
}

function AccessError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="space-y-2">
        <div className="text-[15px] font-semibold text-[var(--text-primary)]">
          无法读取站点配置
        </div>
        <p className="text-[13px] text-[var(--text-secondary)]">请检查网络后重试。</p>
      </div>
      <button type="button" onClick={onRetry} className="control-button inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium">
        <RefreshCw size={14} aria-hidden />
        重试
      </button>
    </div>
  );
}

function PrivateSiteGate() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-[var(--surface-elev)] text-[var(--text-tertiary)]">
        <Lock size={22} strokeWidth={2} />
      </div>
      <div className="space-y-2">
        <div className="text-[15px] font-semibold text-[var(--text-primary)]">站点已设为私有</div>
        <p className="max-w-[32rem] text-[13px] text-[var(--text-secondary)]">
          登录后即可查看节点数据。
        </p>
      </div>
      <a
        href="/admin"
        target="_blank"
        rel="noopener noreferrer"
        className="control-button inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium"
      >
        <LogIn size={14} aria-hidden />
        前往登录
      </a>
    </div>
  );
}
