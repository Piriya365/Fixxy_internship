"use client";

import { useTranslations } from "next-intl";
import type { Product } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { EyeIcon } from "@/components/ui/icons";
import { Stamp } from "@/components/ui/Stamp";
import { baht, partNumber } from "@/lib/format";
import { ProductImage } from "./ProductImage";
import { StockBadge } from "./StockBadge";
import { useAddToCart } from "./useAddToCart";

export function discountPercent(product: Pick<Product, "price" | "originalPrice">): number | null {
  if (!product.originalPrice || product.originalPrice <= product.price) return null;
  return Math.round((1 - product.price / product.originalPrice) * 100);
}

export function Price({ product, size = "md" }: { product: Pick<Product, "price" | "originalPrice">; size?: "md" | "lg" }) {
  const t = useTranslations("shop.card");
  const off = discountPercent(product);
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={size === "lg" ? "font-mono text-3xl font-medium text-steel-100" : "font-mono text-lg font-medium text-steel-100"}>
        {baht(product.price)}
      </span>
      {off !== null && product.originalPrice && (
        <>
          <del className="font-mono text-sm text-steel-500">{baht(product.originalPrice)}</del>
          <span className="sr-only">{t("percentOff", { off })}</span>
        </>
      )}
    </p>
  );
}

export function ProductCard({ product, onQuickView }: { product: Product; onQuickView: (p: Product) => void }) {
  const t = useTranslations("shop.card");
  const tBuy = useTranslations("shop.buy");
  const addToCart = useAddToCart();
  const soldOut = product.stock <= 0;
  const off = discountPercent(product);

  return (
    <li className="flex flex-col bg-ink-950">
      <Link href={`/shop/${product.id}`} className="group relative block" aria-label={product.name} tabIndex={-1}>
        <ProductImage src={product.imageUrl} alt="" sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, 46vw" soldOut={soldOut} />
        {product.isSale && (
          <span className="absolute left-2 top-2">
            <Stamp tone="red" surface="film" className="bg-film">
              {off ? t("saleOff", { off }) : t("sale")}
            </Stamp>
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="flex items-baseline justify-between gap-2 text-sm text-steel-400">
          <span className="truncate">{product.brand}</span>
          <span className="shrink-0 font-mono text-xs text-steel-500">{partNumber(product.id)}</span>
        </p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug">
          <Link href={`/shop/${product.id}`} className="transition-colors hover:text-orange-300">
            {product.name}
          </Link>
        </h3>
        <div className="mt-2">
          <StockBadge stock={product.stock} />
        </div>
        <div className="mt-auto pt-3">
          <Price product={product} />
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              block
              disabled={soldOut}
              onClick={() => addToCart(product)}
              aria-label={soldOut ? t("soldOutNamed", { name: product.name }) : t("addNamed", { name: product.name })}
            >
              {soldOut ? tBuy("outOfStock") : tBuy("addToCart")}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onQuickView(product)} aria-label={t("quickViewNamed", { name: product.name })} className="shrink-0 px-2.5">
              <EyeIcon width={18} height={18} />
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}
