"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Product } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { Quantity } from "@/components/ui/Quantity";
import { useCart } from "@/lib/cart-context";
import { useUI } from "@/lib/ui-context";
import { useAddToCart } from "./useAddToCart";

/** Quantity and add-to-cart on the product page. */
export function ProductBuy({ product }: { product: Product }) {
  const t = useTranslations("shop.buy");
  const addToCart = useAddToCart();
  const { setCartOpen } = useUI();
  const { lines } = useCart();
  const [qty, setQty] = useState(1);
  const soldOut = product.stock <= 0;
  const inCart = lines.find((l) => l.productId === product.id)?.quantity ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {!soldOut && (
          <Quantity value={qty} onChange={setQty} max={Math.min(product.stock, 100)} label={t("quantityFor", { name: product.name })} />
        )}
        <Button size="lg" disabled={soldOut} onClick={() => addToCart(product, qty)} className="min-w-48 flex-1 sm:flex-none">
          {soldOut ? t("outOfStock") : t("addToCart")}
        </Button>
      </div>
      {inCart > 0 && (
        <p className="text-sm text-steel-300">
          {t("inCart", { count: inCart })}{" "}
          <button type="button" onClick={() => setCartOpen(true)} className="text-orange-300 underline underline-offset-2 hover:text-orange-400">
            {t("openCart")}
          </button>
        </p>
      )}
    </div>
  );
}
