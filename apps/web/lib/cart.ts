import {
  FREE_SHIPPING_THRESHOLD,
  MAX_ITEMS_PER_ORDER,
  MAX_QUANTITY_PER_ITEM,
  shippingFeeFor,
  type CreateOrderInput,
  type Product,
} from "@fixxy/shared";

/** What the cart stores about a product. `stock` is the stock seen when it was added; the API re-checks at checkout. */
export interface CartLine {
  productId: string;
  name: string;
  brand: string;
  imageUrl: string;
  price: number;
  quantity: number;
  stock: number;
}

export type CartProduct = Pick<Product, "id" | "name" | "brand" | "imageUrl" | "price" | "stock">;

export type AddResult = "added" | "merged" | "capped" | "out_of_stock" | "cart_full";

export const CART_STORAGE_KEY = "fixxy_cart_v2";

function capFor(stock: number): number {
  return Math.max(0, Math.min(stock, MAX_QUANTITY_PER_ITEM));
}

/** Add `qty` of a product. Merges into an existing line, never exceeds stock or the per-item limit. */
export function addToCart(
  lines: readonly CartLine[],
  product: CartProduct,
  qty = 1,
): { lines: CartLine[]; result: AddResult } {
  const cap = capFor(product.stock);
  const want = Math.max(1, Math.floor(qty));
  if (cap === 0) return { lines: [...lines], result: "out_of_stock" };

  const existing = lines.find((l) => l.productId === product.id);
  if (existing) {
    if (existing.quantity >= cap) return { lines: [...lines], result: "capped" };
    const next = Math.min(existing.quantity + want, cap);
    const result: AddResult = next < existing.quantity + want ? "capped" : "merged";
    return {
      lines: lines.map((l) =>
        l.productId === product.id
          ? { ...l, quantity: next, price: product.price, stock: product.stock, imageUrl: product.imageUrl }
          : l,
      ),
      result,
    };
  }

  if (lines.length >= MAX_ITEMS_PER_ORDER) return { lines: [...lines], result: "cart_full" };
  const quantity = Math.min(want, cap);
  return {
    lines: [
      ...lines,
      {
        productId: product.id,
        name: product.name,
        brand: product.brand,
        imageUrl: product.imageUrl,
        price: product.price,
        quantity,
        stock: product.stock,
      },
    ],
    result: quantity < want ? "capped" : "added",
  };
}

/** Set a line's quantity, clamped to 1..min(stock, per-item limit). */
export function setQuantity(lines: readonly CartLine[], productId: string, quantity: number): CartLine[] {
  const requested = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  return lines.map((l) => {
    if (l.productId !== productId) return l;
    const cap = Math.max(1, capFor(l.stock));
    return { ...l, quantity: Math.min(Math.max(1, requested), cap) };
  });
}

export function removeFromCart(lines: readonly CartLine[], productId: string): CartLine[] {
  return lines.filter((l) => l.productId !== productId);
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((n, l) => n + l.quantity, 0);
}

export function cartSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
}

/** 0 for an empty cart, otherwise the shared shipping rule. */
export function cartShippingFee(lines: readonly CartLine[]): number {
  const subtotal = cartSubtotal(lines);
  return subtotal === 0 ? 0 : shippingFeeFor(subtotal);
}

export function cartTotal(lines: readonly CartLine[]): number {
  return cartSubtotal(lines) + cartShippingFee(lines);
}

/** Baht still needed for free shipping (0 once reached). */
export function freeShippingRemaining(subtotal: number): number {
  return Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
}

/** 0..1 progress towards free shipping. */
export function freeShippingProgress(subtotal: number): number {
  return Math.min(1, Math.max(0, subtotal / FREE_SHIPPING_THRESHOLD));
}

export function toOrderItems(lines: readonly CartLine[]): CreateOrderInput["items"] {
  return lines.map((l) => ({ productId: l.productId, quantity: l.quantity }));
}

function isLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.productId === "string" &&
    typeof v.name === "string" &&
    typeof v.brand === "string" &&
    typeof v.imageUrl === "string" &&
    typeof v.price === "number" &&
    typeof v.quantity === "number" &&
    typeof v.stock === "number" &&
    v.quantity >= 1
  );
}

/** Read the persisted cart defensively: anything malformed is dropped. */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isLine).slice(0, MAX_ITEMS_PER_ORDER);
  } catch {
    return [];
  }
}

export interface ReconcileReport {
  lines: CartLine[];
  /** Names of products that no longer exist (removed from the cart). */
  removed: string[];
  /** Products whose price changed since they were added. */
  priceChanges: { name: string; from: number; to: number }[];
  /** True when stock, quantity or other details changed (not only price). */
  otherChanges: boolean;
}

/**
 * Bring cart lines in line with the current catalog. `fresh[id]` is the product as the server has it,
 * `null` when it was deleted, and missing/undefined when it could not be checked (the line is kept as is).
 * Quantities are clamped to the new stock.
 */
export function reconcileCart(
  lines: readonly CartLine[],
  fresh: Readonly<Record<string, CartProduct | null | undefined>>,
): ReconcileReport {
  const removed: string[] = [];
  const priceChanges: ReconcileReport["priceChanges"] = [];
  let otherChanges = false;
  const next: CartLine[] = [];

  for (const line of lines) {
    const product = fresh[line.productId];
    if (product === undefined) {
      next.push(line);
      continue;
    }
    if (product === null) {
      removed.push(line.name);
      continue;
    }
    const cap = capFor(product.stock);
    const quantity = cap > 0 ? Math.min(line.quantity, cap) : line.quantity;
    if (product.price !== line.price) priceChanges.push({ name: product.name, from: line.price, to: product.price });
    if (quantity !== line.quantity || product.stock !== line.stock || product.name !== line.name || product.brand !== line.brand || product.imageUrl !== line.imageUrl) {
      otherChanges = true;
    }
    next.push({
      productId: line.productId,
      name: product.name,
      brand: product.brand,
      imageUrl: product.imageUrl,
      price: product.price,
      stock: product.stock,
      quantity,
    });
  }
  return { lines: next, removed, priceChanges, otherChanges };
}
