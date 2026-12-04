import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Product } from "@fixxy/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureApiAuth } from "@/lib/api";
import { ToastProvider } from "@/lib/toast-context";
import type { Locale } from "@/i18n/routing";
import { renderWithIntl } from "@/test/intl";
import { ProductForm, parseStockDelta, toProductCreate, toProductUpdate } from "./ProductForm";

const product: Product = {
  id: "p1",
  name: "Brake pad",
  brand: "Brembo",
  category: "parts",
  price: 500,
  originalPrice: null,
  imageUrl: "/image/product_1_1.png",
  description: "Front set",
  isSale: false,
  stock: 4,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fetchMock = vi.fn();
const calls = (method: string) => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === method);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  configureApiAuth(async () => "test-token");
});

function renderForm(p: Product | null, onSaved = vi.fn(), locale: Locale = "en") {
  const user = userEvent.setup();
  renderWithIntl(
    <ToastProvider>
      <ProductForm product={p} open onClose={() => {}} onSaved={onSaved} />
    </ToastProvider>,
    { locale },
  );
  return { user, onSaved };
}

describe("ProductForm", () => {
  it("edit sends the update body without stock", async () => {
    fetchMock.mockResolvedValue(json({ ...product, price: 550 }));
    const { user, onSaved } = renderForm(product);
    const price = screen.getByLabelText(/^Price/);
    await user.clear(price);
    await user.type(price, "550");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [url, init] = calls("PUT")[0]!;
    expect(new URL(String(url)).pathname.endsWith("/products/p1")).toBe(true);
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).not.toHaveProperty("stock");
    expect(body).toMatchObject({ name: "Brake pad", price: 550, category: "parts" });
  });

  it("adjusts stock through PATCH /products/:id/stock with the delta and note", async () => {
    fetchMock.mockResolvedValue(json({ ...product, stock: 14 }));
    const { user, onSaved } = renderForm(product);
    await user.type(screen.getByLabelText("Change by"), "10");
    await user.type(screen.getByLabelText(/Note/), "Supplier delivery");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(calls("PATCH")).toHaveLength(1));
    const [url, init] = calls("PATCH")[0]!;
    expect(new URL(String(url)).pathname.endsWith("/products/p1/stock")).toBe(true);
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({ delta: 10, note: "Supplier delivery" });
    await waitFor(() => expect(screen.getByText("Stock:", { exact: false }).closest("legend")).toHaveTextContent("Stock: 14 in stock"));
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ stock: 14 }));
    expect(calls("PUT")).toHaveLength(0);
  });

  it("refuses a delta that would go below zero without calling the API", async () => {
    const { user } = renderForm(product);
    await user.type(screen.getByLabelText("Change by"), "-5");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/below 0/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the API's 409 when the server refuses the adjustment", async () => {
    fetchMock.mockResolvedValue(json({ statusCode: 409, message: "Stock cannot go below 0" }, 409));
    const { user } = renderForm(product);
    await user.type(screen.getByLabelText("Change by"), "-3");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/stock cannot go below 0/i)).toBeInTheDocument();
  });

  it("speaks Thai, including validation errors and category names", async () => {
    const { user } = renderForm(product, vi.fn(), "th");
    expect(screen.getByRole("heading", { name: "แก้ไขสินค้า" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "อะไหล่" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("ปรับจำนวน"), "-5");
    await user.click(screen.getByRole("button", { name: "ปรับสต็อก" }));
    expect(await screen.findByText("สต็อกจะติดลบ (ตอนนี้มี 4 ชิ้น)")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("create still sends the initial stock; edit has no initial stock field", async () => {
    renderForm(null);
    expect(screen.getByLabelText(/Initial stock/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
  });
});

describe("ProductForm with a legacy base64 image", () => {
  const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

  it("shows the old image in the preview, keeps it out of the field and explains why", () => {
    renderForm({ ...product, imageUrl: PIXEL });
    expect(screen.getByLabelText("Image path or URL")).toHaveValue("");
    expect(screen.getByAltText("Preview of the product image").getAttribute("src")).toBe(PIXEL);
    expect(screen.getByText(/embedded by the old site/i)).toBeInTheDocument();
  });

  it("saves without sending the base64 value", async () => {
    fetchMock.mockResolvedValue(json({ ...product, price: 520 }));
    const { user, onSaved } = renderForm({ ...product, imageUrl: PIXEL });
    const price = screen.getByLabelText(/^Price/);
    await user.clear(price);
    await user.type(price, "520");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const body = JSON.parse((calls("PUT")[0]![1] as RequestInit).body as string);
    expect(body.imageUrl).toBe("/image/no_image.png");
    expect(JSON.stringify(body)).not.toContain("base64");
  });

  it("refuses a pasted base64 value", async () => {
    const { user } = renderForm(product);
    const field = screen.getByLabelText("Image path or URL");
    await user.clear(field);
    await user.click(field);
    await user.paste(PIXEL);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/base64 data isn't accepted/i)).toBeInTheDocument();
    expect(calls("PUT")).toHaveLength(0);
  });
});

describe("product form helpers", () => {
  const base = { name: "Oil", brand: "Shell", category: "parts" as const, price: "300", originalPrice: "", isSale: false, imageUrl: "", description: "", stock: "7" };

  it("toProductCreate includes stock, toProductUpdate does not", () => {
    expect(toProductCreate(base)).toMatchObject({ input: { stock: 7, price: 300 } });
    const upd = toProductUpdate(base);
    expect("input" in upd && "stock" in upd.input).toBe(false);
  });

  it("rejects ? and # in a local image path", () => {
    expect(toProductUpdate({ ...base, imageUrl: "/image/a.png?x=1" })).toHaveProperty("error");
    expect(toProductUpdate({ ...base, imageUrl: "/image/a.png#t" })).toHaveProperty("error");
    expect(toProductUpdate({ ...base, imageUrl: "/image/a.png" })).toHaveProperty("input");
  });

  it("parseStockDelta checks whole non-zero numbers and the floor of 0", () => {
    expect(parseStockDelta("10", 4)).toEqual({ delta: 10 });
    expect(parseStockDelta("-4", 4)).toEqual({ delta: -4 });
    expect(parseStockDelta("-5", 4)).toEqual({ error: { key: "belowZero", values: { current: 4 } } });
    expect(parseStockDelta("0", 4)).toHaveProperty("error");
    expect(parseStockDelta("1.5", 4)).toHaveProperty("error");
    expect(parseStockDelta("", 4)).toHaveProperty("error");
  });
});
