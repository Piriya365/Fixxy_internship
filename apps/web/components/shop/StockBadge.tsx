import { LOW_STOCK_THRESHOLD } from "@fixxy/shared";
import { Stamp } from "@/components/ui/Stamp";

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <Stamp tone="red">Out of stock</Stamp>;
  if (stock <= LOW_STOCK_THRESHOLD) return <Stamp tone="amber">Only {stock} left</Stamp>;
  return <Stamp tone="steel">In stock</Stamp>;
}
