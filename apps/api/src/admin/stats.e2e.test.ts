import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { LOW_STOCK_THRESHOLD, type AdminStats, type Appointment } from "@fixxy/shared";
import { createHarness, type Harness } from "../testutil/app.js";

describe("GET /api/admin/stats (e2e)", () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness(); // now = 2026-12-02 10:30 Bangkok
  });
  afterAll(async () => {
    await h.close();
  });

  const get = async (): Promise<AdminStats> => {
    const admin = await h.admin();
    const res = await h.http().get("/api/admin/stats").set("Authorization", await admin.bearer()).expect(200);
    return res.body as AdminStats;
  };

  it("on an empty shop: zeros and a zero-filled 14-day series ending today", async () => {
    const stats = await get();
    expect(Object.keys(stats).sort()).toEqual(
      [
        "appointmentsPending",
        "appointmentsToday",
        "customersTotal",
        "lowStockProducts",
        "ordersPending",
        "ordersTotal",
        "revenueByDay",
        "revenueTotal",
        "todaySchedule",
      ].sort(),
    );
    expect(stats).toMatchObject({
      revenueTotal: 0,
      ordersTotal: 0,
      ordersPending: 0,
      appointmentsToday: 0,
      appointmentsPending: 0,
      customersTotal: 0,
      lowStockProducts: [],
      todaySchedule: [],
    });
    expect(stats.revenueByDay).toHaveLength(14);
    expect(stats.revenueByDay[0]).toEqual({ date: "2026-11-19", revenue: 0, orders: 0 });
    expect(stats.revenueByDay[13]).toEqual({ date: "2026-12-02", revenue: 0, orders: 0 });
    // contiguous, oldest first
    const dates = stats.revenueByDay.map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
    expect(new Set(dates).size).toBe(14);
  });

  describe("with data", () => {
    const customerA = "CustomerAaaaaaaaaaaaaaaaaaaaa";
    beforeAll(async () => {
      for (const [id, email] of [[customerA, "a@example.com"], ["CustomerBbbbbbbbbbbbbbbbbbbb", "b@example.com"], ["CustomerCcccccccccccccccccccc", "c@example.com"]] as const) {
        await h.put("users", id, { name: email, email, role: "customer", createdAt: "2026-01-01T00:00:00.000Z" });
      }
      await h.put("users", "LegacyNoRole00000000000", { name: "Legacy", email: "l@example.com", createdAt: "2025-01-01T00:00:00.000Z" }); // no role = customer

      const order = (n: number, total: number, status: string, createdAt: string) =>
        h.put("orders", `StatsOrder${String(n).padStart(8, "0")}`, {
          userId: customerA,
          customerEmail: "a@example.com",
          shippingName: "A",
          shippingPhone: "0812345678",
          shippingAddress: "Bangkok",
          paymentMethod: "cod",
          items: [],
          subtotal: total,
          shippingFee: 0,
          total,
          status,
          createdAt: Timestamp.fromDate(new Date(createdAt)),
        });
      await order(1, 1000, "completed", "2026-12-01T18:30:00Z"); // 01:30 on 12-02 in Bangkok (still 12-01 in UTC)
      await order(2, 500, "pending", "2026-12-02T03:00:00Z");
      await order(3, 700, "cancelled", "2026-12-02T03:00:00Z"); // cancelled: no revenue
      await order(4, 200, "confirmed", "2026-11-18T17:30:00Z"); // 00:30 on 11-19 Bangkok: first day of the window
      await order(5, 300, "shipped", "2026-11-18T16:59:00Z"); // 23:59 on 11-18 Bangkok: just outside the window
      await order(6, 400, "pending", "2026-11-25T10:00:00Z");

      const product = (id: string, name: string, stock: number | undefined) =>
        h.put("products", id, { name, brand: "X", category: "parts", price: 10, ...(stock === undefined ? {} : { stock }), createdAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")) });
      await product("StatsProdEmpty0000001", "Empty", 0);
      await product("StatsProdTwo000000001", "Two", 2);
      await product("StatsProdEdge00000001", "Edge", LOW_STOCK_THRESHOLD);
      await product("StatsProdPlenty000001", "Plenty", LOW_STOCK_THRESHOLD + 1);

      const appt = (n: number, date: string, timeSlot: string, status: Appointment["status"]) =>
        h.put("appointments", `StatsAppt${String(n).padStart(8, "0")}`, {
          code: `BK-T${String(n).padStart(5, "0")}`,
          userId: customerA,
          customerName: `Cust ${n}`,
          customerEmail: "a@example.com",
          customerPhone: "0812345678",
          serviceSlug: "engine",
          vehicle: "Car",
          date,
          timeSlot,
          status,
          timeline: [{ status, at: "2026-12-01T00:00:00.000Z", note: null }],
          createdAt: Timestamp.fromDate(new Date("2026-12-01T00:00:00Z")),
        });
      await appt(1, "2026-12-02", "13:00", "confirmed");
      await appt(2, "2026-12-02", "11:00", "pending");
      await appt(3, "2026-12-02", "09:00", "cancelled");
      await appt(4, "2026-12-03", "09:00", "pending");
      // a legacy booking: `time` instead of `timeSlot`, no serviceSlug
      await h.put("appointments", "StatsApptLegacy0001", { userId: customerA, customerName: "Legacy", customerEmail: "l@example.com", date: "2026-12-02", time: "17:00", status: "pending", createdAt: Timestamp.fromDate(new Date("2026-12-01T00:00:00Z")) });
    });

    it("aggregates orders, customers, appointments and stock", async () => {
      const s = await get();
      expect(s.revenueTotal).toBe(1000 + 500 + 200 + 300 + 400); // cancelled excluded
      expect(s.ordersTotal).toBe(6);
      expect(s.ordersPending).toBe(2);
      expect(s.customersTotal).toBe(4); // 3 customers + 1 legacy doc without role; admins are not customers
      expect(s.appointmentsToday).toBe(3); // cancelled excluded; the legacy booking counts
      expect(s.appointmentsPending).toBe(3); // 12-02 11:00, 12-03 09:00 and the legacy one
      expect(s.lowStockProducts).toEqual([
        { id: expect.any(String), name: "Empty", stock: 0 },
        { id: expect.any(String), name: "Two", stock: 2 },
        { id: expect.any(String), name: "Edge", stock: LOW_STOCK_THRESHOLD },
      ]);
    });

    it("revenueByDay groups by Asia/Bangkok day, excludes cancelled, zero-fills", async () => {
      const s = await get();
      expect(s.revenueByDay).toHaveLength(14);
      const byDate = Object.fromEntries(s.revenueByDay.map((d) => [d.date, d]));
      expect(byDate["2026-11-19"]).toEqual({ date: "2026-11-19", revenue: 200, orders: 1 });
      expect(byDate["2026-11-25"]).toEqual({ date: "2026-11-25", revenue: 400, orders: 1 });
      expect(byDate["2026-12-02"]).toEqual({ date: "2026-12-02", revenue: 1500, orders: 2 }); // 01:30 and 10:00 Bangkok
      expect(byDate["2026-11-18"]).toBeUndefined(); // outside the window
      expect(s.revenueByDay.filter((d) => d.revenue === 0 && d.orders === 0)).toHaveLength(11);
      expect(s.revenueByDay.reduce((sum, d) => sum + d.revenue, 0)).toBe(2100);
    });

    it("todaySchedule is today's non-cancelled appointments ordered by time slot", async () => {
      const s = await get();
      expect(s.todaySchedule.map((a) => [a.timeSlot, a.status])).toEqual([
        ["11:00", "pending"],
        ["13:00", "confirmed"],
        ["17:00", "pending"], // legacy `time`
      ]);
      expect(s.todaySchedule[0]).toMatchObject({ date: "2026-12-02", serviceSlug: "engine", customerName: "Cust 2" });
      expect(typeof s.todaySchedule[0]?.createdAt).toBe("string");
    });

    it("follows the shop clock: after midnight Bangkok 'today' moves on", async () => {
      h.clock.set(new Date("2026-12-02T17:30:00Z")); // 2026-12-03 00:30 Bangkok
      try {
        const s = await get();
        expect(s.revenueByDay[13]?.date).toBe("2026-12-03");
        expect(s.revenueByDay[0]?.date).toBe("2026-11-20");
        expect(s.appointmentsToday).toBe(1); // only 12-03 09:00
        expect(s.todaySchedule.map((a) => a.timeSlot)).toEqual(["09:00"]);
      } finally {
        h.clock.set(new Date("2026-12-02T03:30:00Z"));
      }
    });
  });
});
