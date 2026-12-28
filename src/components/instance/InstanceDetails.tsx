import { useEffect, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { useNodeMeta, useNodeMetrics } from "@/hooks/useNode";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useMinuteClock } from "@/hooks/useClock";
import { useTodayTrafficStats } from "@/hooks/useTodayTrafficStats";
import { useNodePingOverviewList } from "@/hooks/usePingOverview";
import { isIpv4Blocked } from "@/utils/ipv4Blocked";
import { formatByteRate, formatBytes, formatNumber, formatTrafficRate, formatUptimeDetailed } from "@/utils/format";
import { getReportedGpuLabel } from "@/utils/gpu";
import { fetchNodeVendor, formatNodeVendor } from "@/utils/nodeVendor";
import { displayIp, maskPrice, onMaskChange, resolveMask, writeMaskOverride } from "@/utils/maskDisplay";
// Doraemon 定制：详情页价格与卡片同一口径（金额+计费周期单位，免费显示「免费」）。
import { formatRenewalPrice } from "@/utils/billing";
import { Flag } from "@/components/ui/Flag";
import { IpStackBadges } from "@/components/node/IpStackBadges";
import { InstancePanel } from "./InstancePanel";
import { AnimatedValue } from "@/components/ui/AnimatedValue";
import { MetricGroup, MetricValue } from "@/components/ui/MetricValue";
// Doraemon 定制 v1.0.6：详情块标题图标（状态/硬件/系统/网络）。
import { Activity, Check, Copy, Cpu, Eye, EyeOff, Monitor, Network } from "@/components/ui/icons";

// Intl.DateTimeFormat 构造开销大，复用一个实例，别每次 metrics 更新都重建。
// Doraemon 定制：最近更新/最后上报显示年月日时分秒，不只时分秒。
const TIME_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function InstanceDetails({
  uuid,
  onNodeReady,
  isAdmin = false,
}: {
  uuid: string;
  onNodeReady?: () => (() => void) | void;
  isAdmin?: boolean;
}) {
  const meta = useNodeMeta(uuid);
  const metrics = useNodeMetrics(uuid);
  const themeSettings = useThemeSettings();
  // Doraemon 定制：页面打码开关与主题设置同步（页面操作写入本地覆盖，优先于设置）。
  const [maskOn, setMaskOn] = useState(() => resolveMask(themeSettings.maskPriceIp, uuid));
  useEffect(() => { setMaskOn(resolveMask(themeSettings.maskPriceIp, uuid)); }, [themeSettings.maskPriceIp, uuid]);
  useEffect(() => onMaskChange(() => setMaskOn(resolveMask(themeSettings.maskPriceIp, uuid))), [themeSettings.maskPriceIp, uuid]);
  // Doraemon 定制：本日流量复用今日流量统计接口（本地零点起算），只查当前节点。
  const now = useMinuteClock();
  const todayTrafficQuery = useTodayTrafficStats([uuid], now);
  // Doraemon 定制：IPv4 被墙判定复用首页 ping overview store（从首页进
  // 详情时已有数据；直达详情无数据则不判定，不新增请求、不误报）。
  const pingItems = useNodePingOverviewList(uuid);
  const isReady = Boolean(meta && metrics);

  useEffect(() => {
    if (!isReady) return;
    return onNodeReady?.();
  }, [isReady, onNodeReady, uuid]);

  // Doraemon 定制：厂商行按节点 IP 查归属地（国家 · 运营商），
  // 后端只在登录态下发 IP，查不到/没 IP 时整行隐藏。
  const vendorIp = isAdmin ? meta?.ipv4 || meta?.ipv6 || "" : "";
  const [vendor, setVendor] = useState("");
  useEffect(() => {
    let cancelled = false;
    setVendor("");
    if (vendorIp) {
      void fetchNodeVendor(vendorIp).then((result) => {
        if (!cancelled) setVendor(formatNodeVendor(result));
      });
    }
    return () => { cancelled = true; };
  }, [vendorIp]);

  if (!meta || !metrics) return null;

  const isOnline = metrics.online;
  const ipv4Blocked = isIpv4Blocked({
    online: metrics.online,
    ipv4: meta.ipv4,
    ipv6: meta.ipv6,
    items: pingItems,
  });
  // Doraemon 定制：详情页运行时长带天/时/分，不只显示天数。
  const uptime = formatUptimeDetailed(metrics.uptime);
  const lastUpdated =
    metrics.updatedAt > 0 ? TIME_FORMATTER.format(metrics.updatedAt) : "—";
  const networkUnit = themeSettings.detailNetworkUnit;
  // 单位族内自适应：mbs 按字节（B/s · KB/s · MB/s），mbps 按比特（Kbps · Mbps · Gbps）。
  const formatNetRate = (bytesPerSec: number) =>
    networkUnit === "mbps"
      ? formatTrafficRate(bytesPerSec)
      : formatByteRate(bytesPerSec);

  const netUp = formatNetRate(metrics.netUp);
  const netDown = formatNetRate(metrics.netDown);
  const ramUsed = splitDisplay(formatBytes(metrics.ramUsed));
  const ramTotal = splitDisplay(formatBytes(metrics.ramTotal));
  const diskUsed = splitDisplay(formatBytes(metrics.diskUsed));
  const diskTotal = splitDisplay(formatBytes(metrics.diskTotal));
  const trafficUp = splitDisplay(formatBytes(metrics.trafficUp));
  const trafficDown = splitDisplay(formatBytes(metrics.trafficDown));
  // Doraemon 定制：本日上传/下载/合计，无采样或读取失败时显示占位，不冒充 0。
  const todayTraffic = todayTrafficQuery.data?.rows.find((row) => row.uuid === uuid);
  const hasTodayTraffic = Boolean(todayTraffic?.hasSamples);
  const todayUp = splitDisplay(formatBytes(todayTraffic?.trafficUp ?? 0));
  const todayDown = splitDisplay(formatBytes(todayTraffic?.trafficDown ?? 0));
  const todayTotal = splitDisplay(
    formatBytes((todayTraffic?.trafficUp ?? 0) + (todayTraffic?.trafficDown ?? 0)),
  );

  // 只呈现身份与累计量，不放百分比/进度条——占比交给下方负载图表，避免重复。
  const cpuLine = `${meta.cpu_name || "—"}${meta.cpu_cores > 0 ? ` ×${meta.cpu_cores}` : ""}`;
  const hasGpu = Boolean(meta.gpu_name.trim() && !/^none$/i.test(meta.gpu_name.trim()));
  const gpuDevices = metrics.gpu?.devices ?? [];
  const reportedGpuLabel = getReportedGpuLabel(metrics.gpu);
  // Doraemon 定制：详情页各块显隐开关（默认开），关闭隐藏对应块、其余自动补位。
  const showNetworkItems =
    themeSettings.detailShowRealtimeNetwork !== false ||
    themeSettings.detailShowTodayTraffic !== false ||
    themeSettings.detailShowTotalTraffic !== false ||
    themeSettings.detailShowConnections !== false ||
    themeSettings.detailShowLoad !== false;
  // Doraemon 定制：IP 仅登录态显示（后端未登录不下发），开关可关；
  // 放网络块单独一行，系统块行数多再塞 IP 太挤。
  const showIp = isAdmin && themeSettings.detailShowIp !== false && Boolean(meta.ipv4 || meta.ipv6);
  const showNetworkBlock = showNetworkItems || showIp;
  // Doraemon 定制：详情页价格行——付费金额+周期单位（/月 /年 /一次性）、免费「免费」、
  // 未设置价格显示「—」；脱敏受主题设置「价格/IP 打码」与页面打码开关共同控制（maskOn），
  // 与卡片一致（免费不打码）。
  const priceLabel = maskPrice(formatRenewalPrice(meta), maskOn) ?? "—";
  const showPrice = themeSettings.detailShowPrice !== false;
  const showSystemBlock = themeSettings.detailShowSystem !== false || showPrice;

  return (
    <InstancePanel
      className="instance-details-panel"
      aside={<>
        {isAdmin && themeSettings.enableAdminButton ? (
        <a
          className="instance-toggle-button"
          href={`/terminal?${new URLSearchParams({ uuid })}`}
          target="_blank"
          rel="noopener noreferrer"
          title="打开当前节点的官方终端；文件管理在工作区工具栏中（Komari 1.5.0+）"
        >
          终端 / 文件管理 ↗
        </a>
        ) : null}
      </>}
      description={
        isOnline ? undefined : "节点当前离线，以下展示最近一次上报的缓存数据。"
      }
    >
      {/* Bento 散卡：相关性高的字段聚在一张卡里，卡与图表卡同一外壳语言。 */}
      <div className="instance-bento">
        {/* 状态卡：纯判断“健不健康、是哪台机器”。 */}
        {themeSettings.detailShowStatus !== false && (
        <section className="instance-bento-card instance-bento-status">
          <BlockTitle icon={<Activity size={14} />} color="var(--status-success)" text="状态" />
          <span
            className={clsx(
              "instance-hero-status",
              isOnline ? "is-online" : "is-offline",
            )}
          >
            <span className="instance-hero-dot" aria-hidden />
            {isOnline ? "在线" : "离线"}
          </span>
          <div className="instance-bento-uptime">
            <span className="instance-bento-uptime-value">
              <AnimatedValue text={uptime} />
            </span>
            <span className="instance-bento-uptime-label">运行时长</span>
          </div>
          {(meta.region || meta.ipv4 || meta.ipv6) && (
            <span className="instance-bento-identity">
              {/* Doraemon 定制：最近更新旁国旗加大到 22px，与标题旁国旗一致。 */}
              {meta.region && <Flag region={meta.region} size={22} />}
              <IpStackBadges ipv4={meta.ipv4} ipv6={meta.ipv6} ipv4Blocked={ipv4Blocked} />
            </span>
          )}
          <span className="instance-bento-updated">
            {isOnline ? "最近更新" : "最后上报"} {lastUpdated}
          </span>
        </section>
        )}

        {/* 硬件卡：资源规格，卡内唯一放大的一组。 */}
        {themeSettings.detailShowHardware !== false && (
        <section className="instance-bento-card instance-bento-hardware">
          <BlockTitle icon={<Cpu size={14} />} color="var(--progress-cpu)" text="硬件" />
          <div className="instance-bento-grid">
            <SpecItem label="CPU" value={cpuLine} primary />
            <SpecItem
              label="内存"
              value={metrics.ramTotal > 0 ? <CapacityPair used={ramUsed} total={ramTotal} /> : "--"}
              primary
            />
            <SpecItem
              label="磁盘"
              value={metrics.diskTotal > 0 ? <CapacityPair used={diskUsed} total={diskTotal} /> : "--"}
              primary
            />
            <SpecItem
              label="Swap"
              value={
                metrics.swapTotal > 0
                  ? <CapacityPair
                      used={splitDisplay(formatBytes(metrics.swapUsed))}
                      total={splitDisplay(formatBytes(metrics.swapTotal))}
                    />
                  : "无"
              }
              primary
            />
            {reportedGpuLabel ? (
              <SpecItem label="监控显卡" value={reportedGpuLabel} wide />
            ) : hasGpu ? (
              <SpecItem label="系统识别显卡" value={meta.gpu_name} wide />
            ) : null}
          </div>
        </section>
        )}

        {/* 系统卡：纯身份信息。Doraemon 定制：价格行也放这里（节点身份/计费），
            独立开关 detailShowPrice；系统块关、价格开时卡内只剩价格行。 */}
        {showSystemBlock && (
        <section className="instance-bento-card instance-bento-system">
          <BlockTitle icon={<Monitor size={14} />} color="var(--progress-memory)" text="系统" />
          <div className="instance-bento-rows">
            {themeSettings.detailShowSystem !== false && (<>
            <InfoRow label="操作系统" value={meta.os || "—"} />
            <InfoRow label="内核" value={meta.kernel_version || "—"} />
            <InfoRow label="架构" value={meta.arch || "—"} />
            <InfoRow label="虚拟化" value={meta.virtualization || "—"} />
            </>)}
            {/* Doraemon 定制 v1.0.7：厂商行在价格前（行序 操作系统/内核/架构/虚拟化/厂商/价格），
                仅登录可见、无真实 IP 或查不到时隐藏。 */}
            {themeSettings.detailShowSystem !== false && isAdmin && vendor && <InfoRow label="厂商" value={vendor} />}
            {showPrice && <InfoRow label="价格" value={priceLabel} />}
          </div>
        </section>
        )}

        {themeSettings.detailShowGpu !== false && gpuDevices.length > 0 && (
          <section className="instance-bento-card instance-bento-gpu" aria-label="GPU 逐卡详情">
            <h2 className="instance-panel-title">GPU 设备 · {metrics.gpu?.count ?? gpuDevices.length}</h2>
            <div className="instance-gpu-devices">
              {gpuDevices.map((device, index) => (
                <div key={index} className="instance-bento-grid instance-gpu-device">
                  <SpecItem label={`GPU ${index + 1}`} value={device.name || "未知型号"} wide />
                  <SpecItem label="使用率" value={device.usage == null ? "—" : `${formatNumber(device.usage)}%`} />
                  <SpecItem label="温度" value={device.temperature == null ? "—" : `${formatNumber(device.temperature)}°C`} />
                  <SpecItem
                    label="显存"
                    value={`${device.memoryUsed == null ? "—" : formatBytes(device.memoryUsed)} / ${device.memoryTotal == null ? "—" : formatBytes(device.memoryTotal)}`}
                    wide
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 网络卡横贯整行：实时速率 + 累计量。 */}
        {showNetworkBlock && (
        <section className="instance-bento-card instance-bento-network">
          <BlockTitle icon={<Network size={14} />} color="var(--progress-network)" text="网络" />
          {showNetworkItems && (
          <div className="instance-bento-grid">
            {themeSettings.detailShowRealtimeNetwork !== false && (
            <SpecItem
              label="实时网络"
              value={
                <span className="instance-network-rates">
                  <NetworkRate direction="↑" value={netUp.value} unit={netUp.unit} />
                  <span className="instance-network-separator" aria-hidden>·</span>
                  <NetworkRate direction="↓" value={netDown.value} unit={netDown.unit} />
                </span>
              }
            />
            )}
            {/* Doraemon 定制：本日流量与总流量并列，毛玻璃小块内显示上传/下载/合计。 */}
            {themeSettings.detailShowTodayTraffic !== false && (
            <SpecItem
              label="本日流量"
              value={
                hasTodayTraffic ? (
                  <span className="instance-network-rates">
                    <NetworkRate direction="↑" value={todayUp.value} unit={todayUp.unit} />
                    <span className="instance-network-separator" aria-hidden>·</span>
                    <NetworkRate direction="↓" value={todayDown.value} unit={todayDown.unit} />
                    <span className="instance-network-separator" aria-hidden>·</span>
                    <MetricGroup><MetricValue tokens={[{ text: "合计 " }, { text: todayTotal.value, animated: true }, { text: ` ${todayTotal.unit}` }]} /></MetricGroup>
                  </span>
                ) : (
                  "—"
                )
              }
            />
            )}
            {themeSettings.detailShowTotalTraffic !== false && (
            <SpecItem
              label="总流量"
              value={
                <span className="instance-network-rates">
                  <NetworkRate direction="↑" value={trafficUp.value} unit={trafficUp.unit} />
                  <span className="instance-network-separator" aria-hidden>·</span>
                  <NetworkRate direction="↓" value={trafficDown.value} unit={trafficDown.unit} />
                </span>
              }
            />
            )}
            {themeSettings.detailShowConnections !== false && (
            <SpecItem
              label="连接"
              value={
                <span className="instance-network-rates">
                  <MetricGroup><MetricValue tokens={[{ text: "TCP " }, { text: String(metrics.connectionsTcp), animated: true }]} /></MetricGroup>
                  <span className="instance-network-separator" aria-hidden>·</span>
                  <MetricGroup><MetricValue tokens={[{ text: "UDP " }, { text: String(metrics.connectionsUdp), animated: true }]} /></MetricGroup>
                </span>
              }
            />
            )}
            {/* Doraemon 定制：负载写全 1/5/15 分钟三档，再接进程数。 */}
            {themeSettings.detailShowLoad !== false && (
            <SpecItem
              label="负载 / 进程"
              value={
                <MetricValue
                  tokens={[
                    { text: formatNumber(metrics.load1), animated: true },
                    { text: " / " },
                    { text: formatNumber(metrics.load5), animated: true },
                    { text: " / " },
                    { text: formatNumber(metrics.load15), animated: true },
                    { text: " · " },
                    { text: String(metrics.process), animated: true },
                  ]}
                />
              }
            />
            )}
          </div>
          )}
          {/* Doraemon 定制：IPv4/IPv6 在网络块下方单独一行并列，各占一半不挤；
              只有一个时占满整行，手机端 CSS 收成一列上下排。 */}
          {showIp && (
            <div className="instance-network-ip-row">
              {/* Doraemon 定制 v1.0.45：IP 显示/隐藏改眼睛图标按钮（睁眼=显示中、
                  闭眼斜杠=已打码），IPv4/IPv6 两行各一个、共用同一 maskOn，
                  价格/IP 同步打码、单节点独立、跟随主题设置默认，逻辑不变。 */}
              {meta.ipv4 && <SpecItem label={<IpLabel text="IPv4" blocked={ipv4Blocked} ip={meta.ipv4} maskOn={maskOn} onToggle={() => { writeMaskOverride(!maskOn, uuid); setMaskOn(!maskOn); }} />} value={<span className="instance-ip-value">{displayIp(meta.ipv4, maskOn)}</span>} />}
              {meta.ipv6 && <SpecItem label={<IpLabel text="IPv6" ip={meta.ipv6} maskOn={maskOn} onToggle={() => { writeMaskOverride(!maskOn, uuid); setMaskOn(!maskOn); }} />} value={<span className="instance-ip-value">{displayIp(meta.ipv6, maskOn)}</span>} />}
            </div>
          )}
        </section>
        )}
      </div>
    </InstancePanel>
  );
}

// Doraemon 定制 v1.0.45：眼睛+复制图标放在「IPv4/IPv6」标签文字后面
// （标签行右侧紧跟标签，不在 IP 数值后面）；掩码状态与价格同步
// （同一 maskOn），按钮点击区 28px。
function IpLabel({ text, ip, maskOn, onToggle, blocked = false }: { text: string; ip: string; maskOn: boolean; onToggle: () => void; blocked?: boolean }) {
  const EyeIcon = maskOn ? EyeOff : Eye;
  const [copied, setCopied] = useState(false);
  // Doraemon 定制 v1.0.45：复制按钮复制真实完整 IP（掩码状态下也一样），
  // 成功后图标变对勾 1.5 秒反馈；剪贴板 API 不可用时走 textarea 兜底。
  const copyIp = async () => {
    try {
      await navigator.clipboard.writeText(ip);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = ip;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return (
    <span className="instance-ip-label">
      {text}
      {blocked && (
        <span
          className="instance-ip-blocked-tag"
          title="IPv4 三网 100% 丢包，IPv6 正常"
        >
          被墙
        </span>
      )}
      <button
        type="button"
        className="instance-ip-eye instance-ip-toggle"
        aria-label={maskOn ? "显示 IP（价格同步显示）" : "隐藏 IP（价格同步打码）"}
        aria-pressed={maskOn}
        title={maskOn ? "点击显示 IP，价格同步显示。单节点独立，未单独设置时跟随主题设置。" : "点击隐藏 IP，价格同步打码。单节点独立，未单独设置时跟随主题设置。"}
        onClick={onToggle}
      >
        <EyeIcon size={16} strokeWidth={2} aria-hidden />
      </button>
      <button
        type="button"
        className="instance-ip-eye instance-ip-copy"
        aria-label={copied ? "已复制 IP" : "复制 IP"}
        title={copied ? "已复制" : "复制完整 IP"}
        onClick={() => void copyIp()}
      >
        {copied ? <Check size={16} strokeWidth={2.4} aria-hidden /> : <Copy size={15} strokeWidth={2} aria-hidden />}
      </button>
    </span>
  );
}

type DisplayPart = { value: string; unit: string };

function splitDisplay(label: string): DisplayPart {
  const separator = label.indexOf(" ");
  return separator < 0
    ? { value: label, unit: "" }
    : { value: label.slice(0, separator), unit: label.slice(separator + 1) };
}

// Doraemon 定制：已用/总量分段成组，手机端上下两行紧凑排，桌面仍一行；
// 手机端每行加小标签「已用/总量」（CSS 只在 ≤560px 显示），不然两行纯数字看不懂。
function CapacityPair({ used, total }: { used: DisplayPart; total: DisplayPart }) {
  return (
    <span className="instance-network-rates">
      <MetricGroup>
        <MetricValue tokens={[{ text: "已用 ", className: "instance-mobile-label" }, { text: used.value, animated: true }, { text: used.unit ? ` ${used.unit}` : "" }]} />
      </MetricGroup>
      <span className="instance-network-separator" aria-hidden>/</span>
      <MetricGroup>
        <MetricValue tokens={[{ text: "总量 ", className: "instance-mobile-label" }, { text: total.value, animated: true }, { text: total.unit ? ` ${total.unit}` : "" }]} />
      </MetricGroup>
    </span>
  );
}

function NetworkRate({
  direction,
  value,
  unit,
}: {
  direction: "↑" | "↓";
  value: string;
  unit: string;
}) {
  // Doraemon 定制：手机端箭头前加小标签「上行/下行」（CSS 只在 ≤560px 显示），
  // 实时网络/本日流量/总流量共用；合计、TCP/UDP 本来就有文字标签。
  return (
    <MetricGroup>
      <MetricValue
        tokens={[
          { text: direction === "↑" ? "上行 " : "下行 ", className: "instance-mobile-label" },
          { text: `${direction} ` },
          { text: value, animated: true },
          { text: ` ${unit}` },
        ]}
      />
    </MetricGroup>
  );
}

// Doraemon 定制 v1.0.6：详情块标题——加粗 + 图标 + 彩色圆点，各块一色好定位。
function BlockTitle({ icon, color, text }: { icon: ReactNode; color: string; text: string }) {
  return (
    <h2 className="instance-block-title">
      <span className="instance-block-title-dot" style={{ background: color }} aria-hidden />
      <span className="instance-block-title-icon" style={{ color }} aria-hidden>{icon}</span>
      {text}
    </h2>
  );
}

function SpecItem({
  label,
  value,
  wide,
  primary,
}: {
  label: ReactNode;
  value: ReactNode;
  wide?: boolean;
  // primary：硬件卡内放大，作为全信息区视觉落点，与其余次要信息拉开层级。
  primary?: boolean;
}) {
  return (
    <div className={clsx("instance-spec-item", wide && "is-wide", primary && "is-primary")}>
      <span className="instance-spec-label">{label}</span>
      <span className="instance-spec-value">{value}</span>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="instance-info-item">
      <span className="instance-info-label">{label}</span>
      <div className="instance-info-value">{value}</div>
    </div>
  );
}
