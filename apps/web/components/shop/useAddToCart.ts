"use client";

import { useCallback } from "react";
import { useCart } from "@/lib/cart-context";
import type { CartProduct } from "@/lib/cart";
import { useToast } from "@/lib/toast-context";

/** Add to cart and tell the person what happened (stock limits included). */
export function useAddToCart() {
  const { add } = useCart();
  const { toast } = useToast();
  return useCallback(
    (product: CartProduct, qty = 1) => {
      const result = add(product, qty);
      switch (result) {
        case "added":
        case "merged":
          toast(`Added ${product.name} to your cart.`, "success");
          break;
        case "capped":
          toast(`Only ${product.stock} of ${product.name} in stock. Your cart has them all.`, "info");
          break;
        case "out_of_stock":
          toast(`${product.name} is out of stock.`, "error");
          break;
        case "cart_full":
          toast("Your cart is full. Check out first, then add more.", "error");
          break;
      }
      return result;
    },
    [add, toast],
  );
}
