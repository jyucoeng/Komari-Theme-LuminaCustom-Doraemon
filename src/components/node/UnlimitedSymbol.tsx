import { Fragment } from "react";
import { UNLIMITED_TRAFFIC_SYMBOL } from "@/utils/traffic";

/**
 * v1.0.66：∞ 字形比数字矮一截，同字号显得偏小——单独包 span 放大
 * 约 4 号（.unlimited-symbol 1.32em，v1.0.69 再大 2 号），基线微调与数字对齐。
 * 文本里没有 ∞ 时原样返回，不多加 DOM。
 */
export function UnlimitedText({ text }: { text: string }) {
  if (!text.includes(UNLIMITED_TRAFFIC_SYMBOL)) return text;
  const parts = text.split(UNLIMITED_TRAFFIC_SYMBOL);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="unlimited-symbol">{UNLIMITED_TRAFFIC_SYMBOL}</span>}
          {part}
        </Fragment>
      ))}
    </>
  );
}
