"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CART_STORAGE_KEY,
  addToCart,
  cartCount,
  cartShippingFee,
  cartSubtotal,
  cartTotal,
  parseStoredCart,
  removeFromCart,
  setQuantity,
  type AddResult,
  type CartLine,
  type CartProduct,
} from "./cart";

interface CartApi {
  lines: CartLine[];
  /** False until localStorage has been read (avoids hydration mismatches). */
  hydrated: boolean;
  count: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  add: (product: CartProduct, qty?: number) => AddResult;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /** The current lines, read synchronously (use after an await, where `lines` may be stale). */
  getLines: () => CartLine[];
  replace: (lines: CartLine[]) => void;
}

const empty: CartApi = {
  lines: [],
  hydrated: true,
  count: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  add: () => "out_of_stock",
  setQty: () => {},
  remove: () => {},
  clear: () => {},
  getLines: () => [],
  replace: () => {},
};

const CartContext = createContext<CartApi>(empty);

export function useCart(): CartApi {
  return useContext(CartContext);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const linesRef = useRef<CartLine[]>(lines);

  const commit = useCallback((next: CartLine[]) => {
    linesRef.current = next;
    setLines(next);
  }, []);

  // Read the saved cart after mount, and follow changes made in other tabs.
  useEffect(() => {
    commit(parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY)));
    setHydrated(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) commit(parseStoredCart(e.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage full or blocked: the cart still works for this session.
    }
  }, [lines, hydrated]);

  const add = useCallback(
    (product: CartProduct, qty = 1) => {
      const { lines: next, result } = addToCart(linesRef.current, product, qty);
      commit(next);
      return result;
    },
    [commit],
  );
  const setQty = useCallback((id: string, qty: number) => commit(setQuantity(linesRef.current, id, qty)), [commit]);
  const remove = useCallback((id: string) => commit(removeFromCart(linesRef.current, id)), [commit]);
  const clear = useCallback(() => commit([]), [commit]);
  const getLines = useCallback(() => linesRef.current, []);

  const value = useMemo<CartApi>(
    () => ({
      lines,
      hydrated,
      count: cartCount(lines),
      subtotal: cartSubtotal(lines),
      shippingFee: cartShippingFee(lines),
      total: cartTotal(lines),
      add,
      setQty,
      remove,
      clear,
      getLines,
      replace: commit,
    }),
    [lines, hydrated, add, setQty, remove, clear, getLines, commit],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
