import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Order, Product } from "@fixxy/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureApiAuth } from "@/lib/api";
import { AuthContext, type AuthApi } from "@/lib/auth-context";
import { CART_STORAGE_KEY, type CartLine } from "@/lib/cart";
import { CartProvider } from "@/lib/cart-context";
import { ToastProvider } from "@/lib/toast-context";
import type { Locale } from "@/i18n/routing";
import { renderWithIntl } from "@/test/intl";
import { CheckoutView } from "./CheckoutView";

const auth: AuthApi = {
  configured: true,
  status: "signed-in",
  user: { id: "u1", email: "a@b.co" },
  profile: { id: "u1", email: "a@b.co", fullName: "Somchai", phone: "0812345678", role: "customer", createdAt: "2026-01-01T00:00:00Z" },
  profileError: null,
  isAdmin: false,
  signIn: async () => {},
  signUp: async () => {},
    signInWithGoogle: async () => {},
    resetPassword: async () => {},
  signOut: async () => {},
  setProfile: () => {},
  refreshProfile: async () => {},
};

const line = (over: Partial<CartLine>): CartLine => ({
  productId: "p1",
  name: "Brake pad",
  brand: "Brembo",
  imageUrl: "/image/product_1_1.png",
  price: 500,
  quantity: 2,
  stock: 10,
  ...over,
});

const product = (over: Partial<Product>): Product => ({
  id: "p1",
  name: "Brake pad",
  brand: "Brembo",
  category: "parts",
  price: 500,
  originalPrice: null,
  imageUrl: "/image/product_1_1.png",
  description: "",
  isSale: false,
  stock: 10,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...over,
});

const order = (over: Partial<Order> = {}): Order => ({
  id: "o1",
  code: "FX-24A7K9",
  userId: "u1",
  customerEmail: "a@b.co",
  shippingName: "Somchai",
  shippingPhone: "0812345678",
  shippingAddress: "1 Test Road, Chiang Mai",
  paymentMethod: "cod",
  items: [{ productId: "p1", name: "Brake pad", brand: "Brembo", imageUrl: "", price: 450, quantity: 2 }],
  subtotal: 900,
  shippingFee: 50,
  total: 950,
  status: "pending",
  timeline: [{ status: "pending", at: "2026-12-03T02:00:00Z", note: null }],
  createdAt: "2026-12-03T02:00:00Z",
  updatedAt: "2026-12-03T02:00:00Z",
  ...over,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const fetchMock = vi.fn();
let catalog: Record<string, Product | null>;
let post: () => Response;

const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");

beforeEach(() => {
  fetchMock.mockReset();
  catalog = { p1: product({ price: 450 }), p2: null };
  post = () => json(order(), 201);
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    if (init?.method === "POST" && path.endsWith("/orders")) return post();
    const id = path.split("/").pop() ?? "";
    const p = catalog[id];
    return p ? json(p) : json({ statusCode: 404, message: "Product not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  configureApiAuth(async () => "test-token");
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([line({}), line({ productId: "p2", name: "Old oil", price: 700, quantity: 1 })]));
});

function renderCheckout(locale: Locale = "en") {
  const user = userEvent.setup();
  renderWithIntl(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <CheckoutView />
        </CartProvider>
      </AuthContext.Provider>
    </ToastProvider>,
    { locale },
  );
  return user;
}

async function fillAddress(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Shipping address/), "1 Test Road, Chiang Mai");
}

describe("CheckoutView", () => {
  it("re-reads cart products on load: updates the price and drops deleted products", async () => {
    renderCheckout();
    // 2 x 450 = 900 + 50 shipping; the deleted product is gone.
    expect(await screen.findByRole("button", { name: "Place order, ฿950" })).toBeEnabled();
    expect(screen.queryByText("Old oil")).not.toBeInTheDocument();
    expect(screen.getByText(/Old oil is no longer sold and was removed/)).toBeInTheDocument();
    expect(screen.getByText(/price of Brake pad changed from ฿500 to ฿450/)).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]")).toMatchObject([{ productId: "p1", price: 450 }]));
  });

  it("sends exactly the contract fields, including expectedTotal equal to the total shown", async () => {
    const user = renderCheckout();
    await screen.findByRole("button", { name: "Place order, ฿950" });
    await fillAddress(user);
    await user.click(screen.getByRole("button", { name: "Place order, ฿950" }));

    expect(await screen.findByTestId("order-code")).toHaveTextContent("FX-24A7K9");
    expect(posts()).toHaveLength(1);
    const [, init] = posts()[0]!;
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      shippingName: "Somchai",
      shippingPhone: "0812345678",
      shippingAddress: "1 Test Road, Chiang Mai",
      paymentMethod: "cod",
      items: [{ productId: "p1", quantity: 2 }],
      expectedTotal: 950,
    });
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBe("[]");
  });

  it("on a 409 'prices changed' refreshes the products and shows the new total to confirm", async () => {
    const user = renderCheckout();
    await screen.findByRole("button", { name: "Place order, ฿950" });
    await fillAddress(user);

    // The price moves again between page load and submit.
    catalog.p1 = product({ price: 400 });
    post = () => json({ statusCode: 409, message: "Prices changed. Review your cart." }, 409);
    await user.click(screen.getByRole("button", { name: "Place order, ฿950" }));

    expect(await screen.findByText(/new total is ฿850/)).toBeInTheDocument(); // 2 x 400 + 50
    expect(screen.getByRole("button", { name: "Place order, ฿850" })).toBeEnabled();
    expect(screen.queryByTestId("order-code")).not.toBeInTheDocument();

    // Confirming sends the new total.
    post = () => json(order({ total: 850 }), 201);
    await user.click(screen.getByRole("button", { name: "Place order, ฿850" }));
    await screen.findByTestId("order-code");
    const body = JSON.parse((posts().at(-1)![1] as RequestInit).body as string);
    expect(body.expectedTotal).toBe(850);
  });

  it("shows the server's message for a 409 that is not about prices (stock or order limit)", async () => {
    const user = renderCheckout();
    await screen.findByRole("button", { name: "Place order, ฿950" });
    await fillAddress(user);
    post = () => json({ statusCode: 409, message: "You already have 5 open orders. Wait for them to be confirmed." }, 409);
    await user.click(screen.getByRole("button", { name: "Place order, ฿950" }));

    expect(await screen.findByText(/you already have 5 open orders/i)).toBeInTheDocument();
    expect(screen.getByText("Order not placed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /your account/i })).toHaveAttribute("href", "/en/account?tab=orders");
    expect(screen.queryByText(/prices changed since/i)).not.toBeInTheDocument();
  });

  it("blocks ordering while a line is out of stock", async () => {
    catalog.p1 = product({ price: 450, stock: 0 });
    renderCheckout();
    expect(await screen.findByText(/some items are out of stock/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /Place order/ })).toBeDisabled());
  });

  it("keeps the cart as it is when the catalog can't be reached", async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError("Failed to fetch");
    });
    renderCheckout();
    const button = await screen.findByRole("button", { name: /Place order/ });
    expect(button).toBeEnabled();
    expect(screen.getByText("Old oil")).toBeInTheDocument();
    expect(screen.getByText("Brake pad")).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]")).toHaveLength(2);
  });

  it("speaks Thai: labels, payment names in Thai only, toasts and the receipt", async () => {
    const user = renderCheckout("th");
    expect(await screen.findByRole("button", { name: "สั่งซื้อ ฿950" })).toBeEnabled();
    expect(screen.getByText(/ราคา Brake pad เปลี่ยนจาก ฿500 เป็น ฿450/)).toBeInTheDocument();
    expect(screen.getByText("สรุปคำสั่งซื้อ")).toBeInTheDocument();
    expect(screen.getByText("เก็บเงินปลายทาง")).toBeInTheDocument();
    expect(screen.queryByText("Cash on delivery")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/^ที่อยู่จัดส่ง/), "1 Test Road, Chiang Mai");
    await user.click(screen.getByRole("button", { name: "สั่งซื้อ ฿950" }));
    expect(await screen.findByTestId("order-code")).toHaveTextContent("FX-24A7K9");
    expect(screen.getByText("รับคำสั่งซื้อแล้ว")).toBeInTheDocument();
    expect(screen.getByText(/สั่งซื้อแล้ว รหัสของคุณคือ FX-24A7K9/)).toBeInTheDocument();
  });
});
