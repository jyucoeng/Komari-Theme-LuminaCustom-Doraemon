import { Fragment } from "react";
import { UNLIMITED_TRAFFIC_SYMBOL } from "@/utils/traffic";

/**
 * v1.0.66：∞ 字形比数字矮一截，同字号显得偏小——单独包 span 放大
 * 约 4 号（.unlimited-symbol 1.32em，v1.0.69 再大 2 号），基线微调与数字对齐。
 * v1.0.70：「10.11 GB / ∞」放大后 ∞ 左侧字距吃掉空格、贴着 /，
 * 前文以 / 结尾时加 unlimited-symbol--after-slash 补左间距；
 * 百分比位单独 ∞ 不加，不受影响。
 * 文本里没有 ∞ 时原样返回，不多加 DOM。
 */
export function UnlimitedText({ text }: { text: string }) {
  if (!text.includes(UNLIMITED_TRAFFIC_SYMBOL)) return text;
  const parts = text.split(UNLIMITED_TRAFFIC_SYMBOL);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span
              className={
                parts[index - 1].trimEnd().endsWith("/")
                  ? "unlimited-symbol unlimited-symbol--after-slash"
                  : "unlimited-symbol"
              }
            >
              {UNLIMITED_TRAFFIC_SYMBOL}
            </span>
          )}
          {part}
        </Fragment>
      ))}
    </>
  );
}
