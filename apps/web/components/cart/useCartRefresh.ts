"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, isApiError } from "@/lib/api";
import { reconcileCart, type CartProduct, type ReconcileReport } from "@/lib/cart";
import { useCart } from "@/lib/cart-context";
import { baht } from "@/lib/format";
import { useToast } from "@/lib/toast-context";

/**
 * Re-reads every cart product from the API so prices, stock and names are current, and removes products
 * that were deleted. Runs once when the checkout opens; `refresh()` can be called again (after a 409).
 */
export function useCartRefresh({ auto }: { auto: boolean }) {
  const t = useTranslations("cart.refresh");
  const cart = useCart();
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const started = useRef(false);

  const refresh = useCallback(async (): Promise<ReconcileReport> => {
    const snapshot = cart.getLines();
    setRefreshing(true);
    try {
      const entries = await Promise.all(
        snapshot.map(async (line): Promise<[string, CartProduct | null | undefined]> => {
          try {
            return [line.productId, await api.products.get(line.productId)];
          } catch (error) {
            // 404: the product was deleted. Anything else (API down): keep the line and carry on.
            return [line.productId, isApiError(error) && error.status === 404 ? null : undefined];
          }
        }),
      );
      // Reconcile against the lines as they are now, in case the person edited the cart meanwhile.
      const report = reconcileCart(cart.getLines(), Object.fromEntries(entries));
      if (report.removed.length || report.priceChanges.length || report.otherChanges) cart.replace(report.lines);
      for (const name of report.removed) toast(t("removed", { name }), "info");
      if (report.priceChanges.length) {
        const first = report.priceChanges[0]!;
        toast(
          report.priceChanges.length === 1
            ? t("priceChanged", { name: first.name, from: baht(first.from), to: baht(first.to) })
            : t("pricesChanged", { count: report.priceChanges.length }),
          "info",
        );
      }
      return report;
    } finally {
      setRefreshing(false);
    }
  }, [cart, toast, t]);

  useEffect(() => {
    if (!auto || started.current || !cart.hydrated || cart.lines.length === 0) return;
    started.current = true;
    void refresh();
  }, [auto, cart.hydrated, cart.lines.length, refresh]);

  return { refreshing, refresh };
}
