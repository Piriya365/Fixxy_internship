import { screen } from "@testing-library/react";
import type { Order } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/intl";
import { OrderCard } from "./OrderCard";

const order: Order = {
  id: "o1",
  code: "FX-24A7K9",
  userId: "u1",
  customerEmail: "a@b.co",
  shippingName: "Somchai Jaidee",
  shippingPhone: "0812345678",
  shippingAddress: "1 Sukhumvit Rd\nBangkok 10110",
  paymentMethod: "promptpay",
  items: [
    { productId: "p1", name: "Brake pads", brand: "Brembo", imageUrl: "/p1.jpg", price: 1200, quantity: 2 },
    { productId: "p2", name: "Oil filter", brand: "Bosch", imageUrl: "/p2.jpg", price: 300, quantity: 1 },
  ],
  subtotal: 2700,
  shippingFee: 0,
  total: 2700,
  status: "processing",
  timeline: [{ status: "pending", at: "2026-12-03T07:05:00Z", note: null }],
  createdAt: "2026-12-03T07:05:00Z",
  updatedAt: "2026-12-03T07:05:00Z",
};

describe("<OrderCard>", () => {
  it("summarises the order in English", () => {
    renderWithIntl(
      <ul>
        <OrderCard order={order} defaultOpen />
      </ul>,
    );
    expect(screen.getByText("3 Dec 2026, 14:05, 2 items")).toBeInTheDocument();
    expect(screen.getAllByText("Packing").length).toBeGreaterThan(0);
    expect(screen.getByText("PromptPay")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
  });

  it("speaks Thai on /th", () => {
    renderWithIntl(
      <ul>
        <OrderCard order={order} defaultOpen />
      </ul>,
      { locale: "th" },
    );
    expect(screen.getByText(/3 ธ\.ค\. 2569.*, 2 รายการ/)).toBeInTheDocument();
    expect(screen.getAllByText("กำลังแพ็ก").length).toBeGreaterThan(0);
    expect(screen.getByText("พร้อมเพย์")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "จำนวน" })).toBeInTheDocument();
    expect(screen.getByText("ฟรี")).toBeInTheDocument();
  });
});
