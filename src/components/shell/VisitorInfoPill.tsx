import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Calendar, Globe, MapPin, Monitor, Network, RadioTower, X } from "@/components/ui/icons";
import { Flag } from "@/components/ui/Flag";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useVisitorInfo } from "@/hooks/useVisitorInfo";
import { parseUserAgent, shortenIp } from "@/utils/visitorInfo";

/**
 * Doraemon 定制（原自定义 Body 访客段原生搬入）：
 * - 桌面左侧边缘「🌐 访客」把手，点开滑出访客卡（城市、Welcome from、
 *   OS、浏览器、IP、ISP、国家、日期；geo 首选 api.ip.sb/geoip/）。
 *   访客卡图标：浏览器用 Globe 地球、ISP 用 RadioTower 信号塔、国家用 MapPin 定位针，更贴切。
 *   移动端（<640px）隐藏把手与卡片。
 * - 底部居中 IP 胶囊条常驻（国家+城市+地区），× 关闭整条（刷新恢复），
 *   可上下拖动；移动端内容横向滚动。
 */
export function VisitorInfoPill() {
  const { showVisitorInfoDesktop, showVisitorInfoMobile, showVisitorButton } =
    useThemeSettings();
  // 与访客按钮/卡片的移动端隐藏断点一致：<640px 算手机版，其余算电脑版。
  const isMobile = useMediaQuery("(max-width: 639px)");
  const showVisitorInfo = isMobile ? showVisitorInfoMobile : showVisitorInfoDesktop;
  const [activated, setActivated] = useState(false);
  const { data } = useVisitorInfo(activated);
  const [dismissed, setDismissed] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{ startY: number; startDragY: number; moved: boolean } | null>(null);

  // 首次输入会结束 LCP 采样；之后再查第三方 IP，避免晚到的信息条成为 LCP。
  useEffect(() => {
    const activate = () => setActivated(true);
    window.addEventListener("pointerdown", activate, { once: true, passive: true });
    window.addEventListener("keydown", activate, { once: true });
    return () => {
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("keydown", activate);
    };
  }, []);

  if (!data) return null;

  const place = [data.country, data.city, data.region]
    .filter((part, index, all) => part && all.indexOf(part) === index)
    .join(" · ");
  const { os, browser } = parseUserAgent(navigator.userAgent);
  const today = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });

  // 底部条上下拖动：纵向位移钳制在视口内，刷新恢复底部。
  const onPillPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { startY: event.clientY, startDragY: dragY, moved: false };
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  };
  const onPillPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const next = drag.startDragY + dy;
    setDragY(Math.max(-(window.innerHeight - 80), Math.min(0, next)));
  };
  const onPillPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <>
      {/* 左侧把手 + 访客卡（移动端 CSS 隐藏；设置可单独关闭） */}
      {showVisitorButton && (
        <>
      <button
        type="button"
        className="visitor-handle"
        aria-expanded={cardOpen}
        onClick={() => setCardOpen((open) => !open)}
      >
        🌐 访客
      </button>
      {cardOpen && (
        <aside className="visitor-card" aria-label="访客信息">
          <button
            type="button"
            className="visitor-card-close"
            aria-label="关闭访客卡"
            onClick={() => setCardOpen(false)}
          >
            <X size={14} strokeWidth={2.4} />
          </button>
          <div className="visitor-card-city">{data.city || data.country || "未知地区"}</div>
          <div className="visitor-card-welcome">
            Welcome from {place || data.country || "未知地区"}
          </div>
          <dl className="visitor-card-rows">
            <div>
              <dt title="操作系统" aria-label="操作系统"><Monitor size={14} /></dt>
              <dd>{os}</dd>
            </div>
            <div>
              <dt title="浏览器" aria-label="浏览器"><Globe size={14} /></dt>
              <dd>{browser}</dd>
            </div>
            <div>
              <dt title="IP" aria-label="IP"><Network size={14} /></dt>
              <dd className="tabular visitor-card-ip" title={data.ip}>
                {/* 长 IPv6 在冒号后断行，避免任意位置挤断。 */}
                {data.ip.split(":").map((part, index, all) => (
                  <span key={index}>
                    {part}
                    {index < all.length - 1 && (
                      <>
                        :<wbr />
                      </>
                    )}
                  </span>
                ))}
              </dd>
            </div>
            {data.org && (
              <div>
                <dt title="ISP" aria-label="ISP"><RadioTower size={14} /></dt>
                <dd>{data.org}</dd>
              </div>
            )}
            {data.country && (
              <div>
                <dt title="国家" aria-label="国家"><MapPin size={14} /></dt>
                <dd>
                  {data.countryCode && <Flag region={data.countryCode} size={13} />}{" "}
                  {data.country}
                </dd>
              </div>
            )}
            <div>
              <dt title="日期" aria-label="日期"><Calendar size={14} /></dt>
              <dd>{today}</dd>
            </div>
          </dl>
        </aside>
      )}
        </>
      )}

      {/* 底部居中 IP 胶囊条（电脑版/手机版开关分别控制） */}
      {showVisitorInfo && !dismissed && (
        <div
          className="visitor-pill"
          role="status"
          style={{ transform: `translateX(-50%) translateY(${dragY}px)` }}
          onPointerDown={onPillPointerDown}
          onPointerMove={onPillPointerMove}
          onPointerUp={onPillPointerUp}
        >
          <span className="visitor-pill-scroll">
            {data.countryCode ? (
              <Flag region={data.countryCode} size={13} />
            ) : (
              <Globe size={13} strokeWidth={2} className="visitor-pill-icon" />
            )}
            <span className="visitor-pill-label">本机 IP</span>
            <span className="visitor-pill-ip tabular is-full" title={data.ip}>
              {data.ip}
            </span>
            <span className="visitor-pill-ip tabular is-short" title={data.ip} aria-hidden>
              {shortenIp(data.ip)}
            </span>
            {place && (
              <>
                <span className="visitor-pill-divider" aria-hidden />
                <span className="visitor-pill-meta" title={place}>
                  {place}
                </span>
              </>
            )}
          </span>
          <button
            type="button"
            className="visitor-pill-close"
            aria-label="关闭本机信息条"
            onClick={() => setDismissed(true)}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <X size={12} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </>
  );
}
