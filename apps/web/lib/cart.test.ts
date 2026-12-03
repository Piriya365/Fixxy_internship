import { FREE_SHIPPING_THRESHOLD, MAX_ITEMS_PER_ORDER, MAX_QUANTITY_PER_ITEM, SHIPPING_FEE } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import {
  addToCart,
  cartCount,
  cartShippingFee,
  cartSubtotal,
  cartTotal,
  freeShippingProgress,
  freeShippingRemaining,
  parseStoredCart,
  reconcileCart,
  removeFromCart,
  setQuantity,
  toOrderItems,
  type CartLine,
  type CartProduct,
} from "./cart";

const product = (over: Partial<CartProduct> = {}): CartProduct => ({
  id: "p1",
  name: "Brake pad",
  brand: "Brembo",
  imageUrl: "/image/product_1_1.png",
  price: 500,
  stock: 10,
  ...over,
});

describe("addToCart", () => {
  it("adds a new line", () => {
    const { lines, result } = addToCart([], product());
    expect(result).toBe("added");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ productId: "p1", quantity: 1, price: 500 });
  });

  it("merges the same product into one line and sums quantities", () => {
    let lines: CartLine[] = [];
    lines = addToCart(lines, product()).lines;
    const second = addToCart(lines, product(), 2);
    expect(second.result).toBe("merged");
    expect(second.lines).toHaveLength(1);
    expect(second.lines[0]?.quantity).toBe(3);
  });

  it("keeps different products as separate lines and does not mutate the input", () => {
    const first = addToCart([], product()).lines;
    const frozen = JSON.stringify(first);
    const next = addToCart(first, product({ id: "p2", name: "Oil" })).lines;
    expect(next).toHaveLength(2);
    expect(JSON.stringify(first)).toBe(frozen);
  });

  it("refreshes the price snapshot when merging", () => {
    const first = addToCart([], product({ price: 500 })).lines;
    const next = addToCart(first, product({ price: 450 })).lines;
    expect(next[0]?.price).toBe(450);
  });

  it("refuses out-of-stock products", () => {
    const { lines, result } = addToCart([], product({ stock: 0 }));
    expect(result).toBe("out_of_stock");
    expect(lines).toEqual([]);
  });

  it("caps at stock and reports it", () => {
    const first = addToCart([], product({ stock: 3 }), 2).lines;
    const second = addToCart(first, product({ stock: 3 }), 5);
    expect(second.result).toBe("capped");
    expect(second.lines[0]?.quantity).toBe(3);
    expect(addToCart(second.lines, product({ stock: 3 })).result).toBe("capped");
  });

  it("caps a single line at the per-item limit", () => {
    const { lines } = addToCart([], product({ stock: 500 }), 1000);
    expect(lines[0]?.quantity).toBe(MAX_QUANTITY_PER_ITEM);
  });

  it("stops adding new lines at the per-order limit", () => {
    let lines: CartLine[] = [];
    for (let i = 0; i < MAX_ITEMS_PER_ORDER; i++) lines = addToCart(lines, product({ id: `p${i}` })).lines;
    const over = addToCart(lines, product({ id: "extra" }));
    expect(over.result).toBe("cart_full");
    expect(over.lines).toHaveLength(MAX_ITEMS_PER_ORDER);
  });
});

describe("setQuantity / removeFromCart", () => {
  const lines = addToCart([], product({ stock: 5 }), 2).lines;

  it("sets a quantity within 1..stock", () => {
    expect(setQuantity(lines, "p1", 4)[0]?.quantity).toBe(4);
    expect(setQuantity(lines, "p1", 99)[0]?.quantity).toBe(5);
    expect(setQuantity(lines, "p1", 0)[0]?.quantity).toBe(1);
    expect(setQuantity(lines, "p1", Number.NaN)[0]?.quantity).toBe(1);
    expect(setQuantity(lines, "p1", 2.9)[0]?.quantity).toBe(2);
  });

  it("ignores unknown ids", () => {
    expect(setQuantity(lines, "nope", 3)).toEqual(lines);
  });

  it("removes a line", () => {
    expect(removeFromCart(lines, "p1")).toEqual([]);
    expect(removeFromCart(lines, "other")).toHaveLength(1);
  });
});

describe("totals and shipping", () => {
  it("is free to ship an empty cart (nothing to ship)", () => {
    expect(cartSubtotal([])).toBe(0);
    expect(cartShippingFee([])).toBe(0);
    expect(cartTotal([])).toBe(0);
  });

  it("charges the shipping fee under the threshold", () => {
    const lines = addToCart([], product({ price: 500 }), 2).lines; // 1000
    expect(cartCount(lines)).toBe(2);
    expect(cartSubtotal(lines)).toBe(1000);
    expect(cartShippingFee(lines)).toBe(SHIPPING_FEE);
    expect(cartTotal(lines)).toBe(1000 + SHIPPING_FEE);
  });

  it("is free at exactly the threshold and above", () => {
    const exact = addToCart([], product({ price: FREE_SHIPPING_THRESHOLD }), 1).lines;
    expect(cartShippingFee(exact)).toBe(0);
    const justUnder = addToCart([], product({ price: FREE_SHIPPING_THRESHOLD - 1 }), 1).lines;
    expect(cartShippingFee(justUnder)).toBe(SHIPPING_FEE);
    expect(cartTotal(exact)).toBe(FREE_SHIPPING_THRESHOLD);
  });

  it("reports progress towards free shipping", () => {
    expect(freeShippingRemaining(1000)).toBe(500);
    expect(freeShippingRemaining(2000)).toBe(0);
    expect(freeShippingProgress(750)).toBe(0.5);
    expect(freeShippingProgress(5000)).toBe(1);
  });

  it("sends only productId and quantity to the API", () => {
    const lines = addToCart([], product(), 3).lines;
    expect(toOrderItems(lines)).toEqual([{ productId: "p1", quantity: 3 }]);
  });
});

describe("parseStoredCart", () => {
  it("round-trips a saved cart", () => {
    const lines = addToCart([], product(), 2).lines;
    expect(parseStoredCart(JSON.stringify(lines))).toEqual(lines);
  });

  it("drops malformed input instead of throwing", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("not json")).toEqual([]);
    expect(parseStoredCart('{"a":1}')).toEqual([]);
    expect(parseStoredCart(JSON.stringify([{ productId: "x" }, null, 5]))).toEqual([]);
  });
});

describe("reconcileCart", () => {
  const base: CartLine[] = [
    { productId: "a", name: "A", brand: "X", imageUrl: "/a.png", price: 100, quantity: 5, stock: 10 },
    { productId: "b", name: "B", brand: "X", imageUrl: "/b.png", price: 200, quantity: 1, stock: 3 },
    { productId: "c", name: "C", brand: "X", imageUrl: "/c.png", price: 300, quantity: 1, stock: 3 },
  ];
  const fresh = (id: string, over: Partial<CartProduct> = {}): CartProduct => {
    const l = base.find((x) => x.productId === id)!;
    return { id, name: l.name, brand: l.brand, imageUrl: l.imageUrl, price: l.price, stock: l.stock, ...over };
  };

  it("updates price, stock and name, and clamps quantity to the new stock", () => {
    const r = reconcileCart(base, { a: fresh("a", { price: 90, stock: 2, name: "A2" }), b: fresh("b"), c: fresh("c") });
    expect(r.lines[0]).toMatchObject({ name: "A2", price: 90, stock: 2, quantity: 2 });
    expect(r.priceChanges).toEqual([{ name: "A2", from: 100, to: 90 }]);
    expect(r.otherChanges).toBe(true);
    expect(r.removed).toEqual([]);
  });

  it("removes deleted products (null) and keeps unchecked ones (undefined)", () => {
    const r = reconcileCart(base, { a: fresh("a"), b: null });
    expect(r.lines.map((l) => l.productId)).toEqual(["a", "c"]);
    expect(r.removed).toEqual(["B"]);
  });

  it("reports no changes when nothing moved", () => {
    const r = reconcileCart(base, { a: fresh("a"), b: fresh("b"), c: fresh("c") });
    expect(r.priceChanges).toEqual([]);
    expect(r.otherChanges).toBe(false);
    expect(r.lines).toEqual(base);
  });

  it("keeps the quantity of a sold-out line (checkout blocks it instead)", () => {
    const r = reconcileCart(base, { a: fresh("a", { stock: 0 }) });
    expect(r.lines[0]).toMatchObject({ stock: 0, quantity: 5 });
  });
});
