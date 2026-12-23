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

  return (
    <span
      className="inline-flex items-center shrink-0"
      style={{
        width: size + 8,
        height: size,
        lineHeight: 0,
        // Doraemon 定制 v1.0.10：国旗放大铺满边框框——框圆角裁切、
        // 图 cover 填满无内边距（大/小/mini/列表/详情共用本组件一致）。
        overflow: "hidden",
        borderRadius: 3,
      }}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
        }}
        onError={() => setFailedSrc(src)}
      />
    </span>
  );
}
