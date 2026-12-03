import { describe, expect, it, vi, afterEach } from "vitest";
import { api, configureApiAuth } from "./api";
import { addToCart, parseStoredCart, removeFromCart, setQuantity, toOrderItems } from "./cart";
import { partNumber } from "./format";

// Firestore auto-IDs: 20 chars, mixed case, not UUIDs. Two of them can differ only by case.
const A = "xK9ZpQ2mLwV8aBcD3eFg";
const B = "XK9ZPQ2MLWV8ABCD3EFG";

const product = (id: string) => ({ id, name: `P ${id}`, brand: "B", imageUrl: "/image/a.png", price: 100, stock: 5 });

afterEach(() => vi.unstubAllGlobals());

describe("Firestore-style ids", () => {
  it("the cart treats ids that differ only by case as different products", () => {
    let lines = addToCart([], product(A)).lines;
    lines = addToCart(lines, product(B)).lines;
    expect(lines.map((l) => l.productId)).toEqual([A, B]);
    expect(setQuantity(lines, B, 3).find((l) => l.productId === A)?.quantity).toBe(1);
    expect(removeFromCart(lines, A).map((l) => l.productId)).toEqual([B]);
    expect(toOrderItems(lines)).toEqual([
      { productId: A, quantity: 1 },
      { productId: B, quantity: 1 },
    ]);
  });

  it("stored carts keep the id exactly as written", () => {
    const lines = addToCart([], product(A)).lines;
    expect(parseStoredCart(JSON.stringify(lines))[0]?.productId).toBe(A);
  });

  it("requests /products/:id with the id's case intact", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: A }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    configureApiAuth(async () => null);
    await api.products.get(A);
    expect(new URL(String((fetchMock.mock.calls[0] as unknown[])[0])).pathname.endsWith(`/products/${A}`)).toBe(true);
  });

  it("part numbers keep distinct ids readable", () => {
    expect(partNumber(A)).toBe("P/N XK9ZPQ");
  });
});
