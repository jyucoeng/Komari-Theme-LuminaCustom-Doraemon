import { useEffect } from "react";
import { usePublicConfig } from "@/hooks/usePublicConfig";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { createPwaManifest } from "@/utils/pwa";

function readMeta(selector: string) {
  return document.querySelector<HTMLMetaElement>(selector)?.content.trim() || "";
}

function updateMeta(attr: "name" | "property", key: string, value: string) {
  let element = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attr, key);
    document.head.append(element);
  }
  element.content = value;
}

// Doraemon 定制：浏览器标签图标可在主题设置改。已有的 icon/apple-touch-icon
// 链接直接换 href，没有就新建一个 rel=icon。
function updateFavicon(url: string) {
  let icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (!icon) {
    icon = document.createElement("link");
    icon.rel = "icon";
    document.head.append(icon);
  }
  icon.href = url;
  const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.href = url;
}

export function useSiteMetadata() {
  const { data: config } = usePublicConfig();
  // Doraemon 定制：标签页标题（留空跟站点名）与 favicon 读主题设置。
  const { tabTitle, tabFaviconUrl } = useThemeSettings();

  useEffect(() => {
    const siteName = config?.sitename?.trim() || document.title.trim();
    const description =
      config?.description?.trim() || readMeta('meta[name="description"]');

    // 标签页标题：设置了就用设置的，留空跟站点名。
    const effectiveTitle = tabTitle || siteName;
    if (effectiveTitle) document.title = effectiveTitle;
    updateFavicon(tabFaviconUrl);

    if (siteName) {
      updateMeta("property", "og:title", siteName);
      updateMeta("name", "twitter:title", siteName);
      updateMeta("name", "apple-mobile-web-app-title", siteName);
    }
    if (description) {
      updateMeta("property", "og:description", description);
      updateMeta("name", "twitter:description", description);
    }

    let disposed = false;
    const link = document.createElement("link");
    link.rel = "manifest";
    void createPwaManifest(siteName, description).then((manifest) => {
      if (disposed) return;
      link.href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifest))}`;
      document.head.append(link);
    }).catch((error) => {
      if (!disposed) console.warn("LuminaLite: could not prepare PWA metadata", error);
    });
    return () => {
      disposed = true;
      link.remove();
    };
  }, [config?.sitename, config?.description, tabTitle, tabFaviconUrl]);
}
