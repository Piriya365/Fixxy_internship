import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Product } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import { CartProvider } from "@/lib/cart-context";
import { ToastProvider } from "@/lib/toast-context";
import { renderWithIntl } from "@/test/intl";
import { ProductCard } from "./ProductCard";
import { QuickView } from "./QuickView";
import { StockBadge } from "./StockBadge";

const product = (over: Partial<Product> = {}): Product => ({
  id: "p1abc9",
  name: "Brake pad",
  brand: "Brembo",
  category: "parts",
  price: 450,
  originalPrice: 500,
  imageUrl: "/image/product_1_1.png",
  description: "",
  isSale: true,
  stock: 10,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...over,
});

describe("shop labels", () => {
  it("renders the card in English with locale-prefixed links", () => {
    renderWithIntl(
      <ul>
        <ProductCard product={product()} onQuickView={() => {}} />
      </ul>,
    );
    expect(screen.getByText("Sale -10%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Brake pad to cart" })).toHaveTextContent("Add to cart");
    for (const link of screen.getAllByRole("link", { name: "Brake pad" })) expect(link).toHaveAttribute("href", "/en/shop/p1abc9");
    expect(screen.getByText("P/N P1ABC9")).toBeInTheDocument();
  });

  it("renders the card in Thai and toasts in Thai", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ToastProvider>
        <CartProvider>
          <ul>
            <ProductCard product={product()} onQuickView={() => {}} />
          </ul>
        </CartProvider>
      </ToastProvider>,
      { locale: "th" },
    );
    expect(screen.getByText("ลด 10%")).toBeInTheDocument();
    expect(screen.getByText("มีสินค้า")).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Brake pad" })) expect(link).toHaveAttribute("href", "/th/shop/p1abc9");
    await user.click(screen.getByRole("button", { name: "ใส่ Brake pad ลงตะกร้า" }));
    expect(await screen.findByText("ใส่ Brake pad ลงตะกร้าแล้ว")).toBeInTheDocument();
  });

  it("stock badges in both languages", () => {
    const { unmount } = renderWithIntl(<StockBadge stock={2} />);
    expect(screen.getByText("Only 2 left")).toBeInTheDocument();
    unmount();
    renderWithIntl(<StockBadge stock={0} />, { locale: "th" });
    expect(screen.getByText("สินค้าหมด")).toBeInTheDocument();
  });

  it("quick view shows the Thai category and sold-out state", () => {
    renderWithIntl(<QuickView product={product({ stock: 0, category: "oil-fluids" })} onClose={() => {}} />, { locale: "th" });
    const dialog = screen.getByRole("dialog", { name: "ดูด่วน Brake pad" });
    expect(within(dialog).getByText("น้ำมันและของเหลว")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "สินค้าหมด" })).toBeDisabled();
    expect(within(dialog).getByText("ยังไม่มีรายละเอียด")).toBeInTheDocument();
  });
});
