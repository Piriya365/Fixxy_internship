import { LOW_STOCK_THRESHOLD } from "@fixxy/shared";
import { useTranslations } from "next-intl";
import { Stamp } from "@/components/ui/Stamp";

export function StockBadge({ stock }: { stock: number }) {
  const t = useTranslations("shop.stock");
  if (stock <= 0) return <Stamp tone="red">{t("out")}</Stamp>;
  if (stock <= LOW_STOCK_THRESHOLD) return <Stamp tone="amber">{t("low", { count: stock })}</Stamp>;
  return <Stamp tone="steel">{t("in")}</Stamp>;
}
