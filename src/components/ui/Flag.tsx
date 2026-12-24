import { useState } from "react";
import { getCountryCodeFromRegion } from "@/utils/geo";

interface FlagProps {
  region?: string | null;
  size?: number;
}

export function Flag({ region, size = 14 }: FlagProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Doraemon 定制 v1.0.2：无国旗（地区为空/无法识别/旗帜图加载失败）时
  // 直接不渲染、不留空占位，名称自适应顶到状态点后；有国旗保持原样。
  const flagCode = getCountryCodeFromRegion(region);
  if (!flagCode) return null;

  const src = `/assets/flags/${flagCode}.svg`;
  const alt = `地区旗帜: ${flagCode}`;

  if (failedSrc === src) return null;

  // v1.0.45 性能：span 包裹层与 img 合并为单 img（32 卡少 32 节点），
  // 尺寸/圆角裁切/cover 与原两层一致。
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="shrink-0"
      style={{
        width: size + 8,
        height: size,
        lineHeight: 0,
        overflow: "hidden",
        borderRadius: 3,
        objectFit: "cover",
        display: "block",
      }}
      onError={() => setFailedSrc(src)}
    />
  );
}
