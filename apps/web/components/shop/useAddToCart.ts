"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { useCart } from "@/lib/cart-context";
import type { CartProduct } from "@/lib/cart";
import { useToast } from "@/lib/toast-context";

/** Add to cart and tell the person what happened (stock limits included). */
export function useAddToCart() {
  const t = useTranslations("shop.toast");
  const { add } = useCart();
  const { toast } = useToast();
  return useCallback(
    (product: CartProduct, qty = 1) => {
      const result = add(product, qty);
      switch (result) {
        case "added":
        case "merged":
          toast(t("added", { name: product.name }), "success");
          break;
        case "capped":
          toast(t("capped", { stock: product.stock, name: product.name }), "info");
          break;
        case "out_of_stock":
          toast(t("outOfStock", { name: product.name }), "error");
          break;
        case "cart_full":
          toast(t("cartFull"), "error");
          break;
      }
      return result;
    },
    [add, toast, t],
  );
}
