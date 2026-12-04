import { screen } from "@testing-library/react";
import type { AdminStats, Appointment } from "@fixxy/shared";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/intl";
import { Overview } from "./Overview";

const booking: Appointment = {
  id: "a1",
  code: "BK-7Q2M4D",
  userId: "u1",
  customerName: "Somchai",
  customerEmail: "s@example.com",
  customerPhone: "0812345678",
  serviceSlug: "brake",
  vehicle: "Mazda RX-7",
  date: "2026-12-03",
  timeSlot: "09:00",
  message: "",
  status: "pending",
  timeline: [],
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const stats: AdminStats = {
  revenueTotal: 12500,
  ordersTotal: 9,
  ordersPending: 2,
  appointmentsToday: 1,
  appointmentsPending: 1,
  customersTotal: 30,
  lowStockProducts: [{ id: "p1", name: "Brake pad", stock: 3 }],
  revenueByDay: [
    { date: "2026-12-02", revenue: 2500, orders: 1 },
    { date: "2026-12-03", revenue: 0, orders: 0 },
  ],
  todaySchedule: [booking],
};

describe("<Overview>", () => {
  it("shows the KPIs, chart and lists in English", () => {
    renderWithIntl(<Overview stats={stats} onRestock={vi.fn()} />);
    expect(screen.getByText("2 pending")).toBeInTheDocument();
    expect(screen.getByText("1 booking")).toBeInTheDocument();
    expect(screen.getByText("Revenue, last 2 days")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 Dec: ฿2,500 from 1 order" })).toBeInTheDocument();
    expect(screen.getByText("Requested")).toBeInTheDocument();
    expect(screen.getByText("Brake Repair & Service")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Brake pad to restock" })).toBeInTheDocument();
  });

  it("speaks Thai, with Thai dates and status labels", () => {
    renderWithIntl(<Overview stats={stats} onRestock={vi.fn()} />, { locale: "th" });
    expect(screen.getByText("รอดำเนินการ 2")).toBeInTheDocument();
    expect(screen.getByText("ตารางงานวันนี้")).toBeInTheDocument();
    expect(screen.getByText("รายได้ 2 วันล่าสุด")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 ธ.ค.: ฿2,500 จาก 1 คำสั่งซื้อ" })).toBeInTheDocument();
    expect(screen.getByText("รอยืนยัน")).toBeInTheDocument();
    expect(screen.getByText("เหลือ 3 ชิ้น")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "แก้ไข Brake pad เพื่อเติมสต็อก" })).toBeInTheDocument();
  });
});
