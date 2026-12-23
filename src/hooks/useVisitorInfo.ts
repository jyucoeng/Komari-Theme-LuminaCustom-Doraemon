import { useQuery } from "@tanstack/react-query";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { withTimeoutSignal } from "@/utils/abort";
import { VISITOR_INFO_PROVIDERS, type VisitorInfo } from "@/utils/visitorInfo";

const PROVIDER_TIMEOUT_MS = 8_000;

async function fetchVisitorInfo(signal?: AbortSignal): Promise<VisitorInfo | null> {
  for (const provider of VISITOR_INFO_PROVIDERS) {
    // 串行而非并发：第一家成功就不该再把访客 IP 送给另外两家。
    try {
      const payload = await withTimeoutSignal(
        async (timeoutSignal) => {
          const response = await fetch(provider.url, {
            headers: { Accept: "application/json" },
            signal: timeoutSignal,
          });
          return response.ok ? ((await response.json()) as unknown) : null;
        },
        PROVIDER_TIMEOUT_MS,
        signal,
      );
      if (payload == null) continue;
      const info = provider.normalize(payload);
      if (info) return info;
    } catch {
      if (signal?.aborted) throw new Error("aborted");
      // 单家失败就换下一家；三家都失败时返回 null，调用方保留按钮并提示获取失败。
    }
  }
  return null;
}

/**
 * 访客自身的 IP 信息。同一次会话内不会变，所以查一次就长期复用，
 * 也不随路由切换重取（react-query 按 key 缓存）。
 */
export function useVisitorInfo() {
  const { isReady, showVisitorInfoDesktop, showVisitorInfoMobile, showVisitorButton } =
    useThemeSettings();
  return useQuery({
    queryKey: ["visitor-info"],
    queryFn: ({ signal }) => fetchVisitorInfo(signal),
    // 底部信息条与左侧访客按钮共用同一份访客信息，任一开启都要取数。
    // 进页面就取，不等首次点击/按键——否则刷新后按钮迟迟不出现，用户会以为没了。
    enabled:
      isReady &&
      (showVisitorInfoDesktop || showVisitorInfoMobile || showVisitorButton),
    staleTime: Infinity,
    gcTime: Infinity,
    // 三家接口内部已经逐个回退过了，整体再重试只是把同样的请求重发一遍。
    retry: false,
    refetchOnWindowFocus: false,
  });
}
