// Doraemon 定制：价格胶囊左侧圆形币种图标（截图样式）。
// $ 价格用 $，免费/¥ 用 ¥，其他币种符号原样放进圆圈。
export function priceChipSymbol(price: string): string {
  if (price.startsWith("$")) return "$";
  if (price === "免费" || price.startsWith("¥") || price.startsWith("￥")) return "¥";
  const match = price.match(/^[^\d\s]/);
  return match ? match[0] : "¥";
}

export function PriceChipIcon({ price, size = 14 }: { price: string; size?: number }) {
  return (
    <span
      className="price-chip-icon"
      aria-hidden
      style={{ width: size, height: size, fontSize: size - 4 }}
    >
      {priceChipSymbol(price)}
    </span>
  );
}
