"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { Product } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { Quantity } from "@/components/ui/Quantity";
import { Link } from "@/i18n/navigation";
import { partNumber } from "@/lib/format";
import { Price } from "./ProductCard";
import { ProductImage } from "./ProductImage";
import { StockBadge } from "./StockBadge";
import { useAddToCart } from "./useAddToCart";

export function QuickView({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const t = useTranslations("shop.quickView");
  const tBuy = useTranslations("shop.buy");
  const tStatus = useTranslations("status");
  const addToCart = useAddToCart();
  const [qty, setQty] = useState(1);
  useEffect(() => setQty(1), [product?.id]);

  const soldOut = (product?.stock ?? 0) <= 0;
  return (
    <Dialog open={Boolean(product)} onClose={onClose} label={product ? t("labelNamed", { name: product.name }) : t("label")}>
      {product && (
        <div className="grid sm:grid-cols-2">
          <ProductImage src={product.imageUrl} alt={product.name} sizes="(min-width: 640px) 320px, 100vw" soldOut={soldOut} />
          <div className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-steel-400">
                {product.brand} <span className="ml-1 font-mono text-xs text-steel-500">{partNumber(product.id)}</span>
              </p>
              <CloseButton onClick={onClose} />
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold leading-tight">{product.name}</h2>
            <div className="mt-3 flex items-center gap-3">
              <StockBadge stock={product.stock} />
              <span className="text-sm text-steel-400">{tStatus(`category.${product.category}`)}</span>
            </div>
            <p className="mt-4 line-clamp-4 text-sm text-steel-300">{product.description || t("noDescription")}</p>
            <div className="mt-auto pt-5">
              <Price product={product} size="lg" />
              <div className="mt-4 flex items-center gap-3">
                {!soldOut && (
                  <Quantity value={qty} onChange={setQty} max={Math.min(product.stock, 100)} label={tBuy("quantityFor", { name: product.name })} />
                )}
                <Button
                  data-autofocus
                  block
                  disabled={soldOut}
                  onClick={() => {
                    addToCart(product, qty);
                    onClose();
                  }}
                >
                  {soldOut ? tBuy("outOfStock") : tBuy("addToCart")}
                </Button>
              </div>
              <Link href={`/shop/${product.id}`} onClick={onClose} className="mt-4 inline-block text-sm text-orange-300 underline underline-offset-2 hover:text-orange-400">
                {t("fullDetails")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

