import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  MAX_ACTIVE_APPOINTMENTS_PER_USER,
  MAX_OPEN_ORDERS_PER_USER,
  MAX_ORDER_SUBTOTAL,
  type Appointment,
  type CreateAppointmentInput,
  type Order,
  type Product,
  type ProductInput,
} from "@fixxy/shared";
import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { configureApp } from "./app.setup.js";
import { parseTrustProxy } from "./config/env.js";
import { createHarness, type Harness, type TestUser } from "./testutil/app.js";
import { Controller, Get, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

const MISSING = "NoSuchProduct0000001";

describe("hardening (e2e)", () => {
  let h: Harness;
  let adminAuth: string;
  let admin: TestUser;

  const makeProduct = async (over: Partial<ProductInput> = {}): Promise<Product> =>
    (
      await h
        .http()
        .post("/api/products")
        .set("Authorization", adminAuth)
        .send({ name: "Part", brand: "Bosch", category: "parts", price: 500, stock: 10, ...over })
        .expect(201)
    ).body as Product;
  const stockOf = async (id: string): Promise<number> => ((await h.get("products", id))?.["stock"] as number | undefined) ?? -1;
  const ordersOf = async (userId: string) => (await h.all("orders")).filter((o) => o["userId"] === userId);
  const orderPayload = (items: { productId: string; quantity: number }[], over: Record<string, unknown> = {}) => ({
    shippingName: "Somchai",
    shippingPhone: "0812345678",
    shippingAddress: "Bangkok",
    paymentMethod: "cod",
    items,
    ...over,
  });
  const place = async (u: TestUser, payload: unknown) =>
    h.http().post("/api/orders").set("Authorization", await u.bearer()).send(payload as object);
  const setOrder = (id: string, status: string) =>
    h.http().patch(`/api/orders/${id}/status`).set("Authorization", adminAuth).send({ status });
  const apptInput = (over: Partial<CreateAppointmentInput> = {}): CreateAppointmentInput => ({
    customerName: "Somchai",
    customerPhone: "0812345678",
    serviceSlug: "brake",
    vehicle: "Car",
    date: "2026-12-10",
    timeSlot: "11:00",
    ...over,
  });
  const book = async (u: TestUser, over: Partial<CreateAppointmentInput> = {}) =>
    h.http().post("/api/appointments").set("Authorization", await u.bearer()).send(apptInput(over));
  const setAppt = (id: string, status: string) =>
    h.http().patch(`/api/appointments/${id}/status`).set("Authorization", adminAuth).send({ status });

  beforeAll(async () => {
    h = await createHarness();
    admin = await h.admin();
    adminAuth = await admin.bearer();
  });
  afterAll(async () => {
    await h.close();
  });

  describe("PATCH /products/:id/stock", () => {
    const adjust = (id: string, body: unknown, auth = adminAuth) =>
      h.http().patch(`/api/products/${id}/stock`).set("Authorization", auth).send(body as object);

    it("adds and removes stock atomically and returns the Product", async () => {
      const p = await makeProduct({ stock: 10 });
      const up = await adjust(p.id, { delta: 5, note: "delivery" });
      expect(up.status).toBe(200);
      expect(up.body).toMatchObject({ id: p.id, stock: 15, name: "Part" });
      const down = await adjust(p.id, { delta: -15 });
      expect(down.status).toBe(200);
      expect(down.body.stock).toBe(0);
    });

    it("409 and no change when the result would be below 0", async () => {
      const p = await makeProduct({ name: "Tiny", stock: 3 });
      const res = await adjust(p.id, { delta: -4 });
      expect(res.status).toBe(409);
      expect(res.body.message).toContain("Tiny");
      expect(await stockOf(p.id)).toBe(3);
    });

    it("concurrent decrements can never push stock below 0", async () => {
      const p = await makeProduct({ stock: 5 });
      const results = await Promise.all(Array.from({ length: 4 }, () => adjust(p.id, { delta: -2 })));
      expect(results.filter((r) => r.status === 200)).toHaveLength(2);
      expect(results.filter((r) => r.status === 409)).toHaveLength(2);
      expect(await stockOf(p.id)).toBe(1);
    });

    it.each([
      ["zero", { delta: 0 }],
      ["fractional", { delta: 1.5 }],
      ["string", { delta: "5" }],
      ["above +10000", { delta: 10_001 }],
      ["below -10000", { delta: -10_001 }],
      ["missing", {}],
      ["extra field", { delta: 1, stock: 99 }],
      ["empty note", { delta: 1, note: "" }],
    ])("400 for %s delta body", async (_l, body) => {
      const p = await makeProduct({ stock: 5 });
      expect((await adjust(p.id, body)).status).toBe(400);
      expect(await stockOf(p.id)).toBe(5);
    });

    it("accepts the +-10000 boundary", async () => {
      const p = await makeProduct({ stock: 10_000 });
      expect((await adjust(p.id, { delta: 10_000 })).body.stock).toBe(20_000);
      expect((await adjust(p.id, { delta: -10_000 })).body.stock).toBe(10_000);
    });

    it("404 for unknown product; 403 customer; 401 anonymous", async () => {
      expect((await adjust(MISSING, { delta: 1 })).status).toBe(404);
      expect((await adjust("no%20id", { delta: 1 })).status).toBe(404);
      const p = await makeProduct();
      expect((await adjust(p.id, { delta: 1 }, await h.user().bearer())).status).toBe(403);
      await h.http().patch(`/api/products/${p.id}/stock`).send({ delta: 1 }).expect(401);
    });

    it("PUT /products/:id rejects a stock field (400) and leaves stock alone", async () => {
      const p = await makeProduct({ stock: 4 });
      const res = await h
        .http()
        .put(`/api/products/${p.id}`)
        .set("Authorization", adminAuth)
        .send({ name: "N", brand: "B", category: "parts", price: 10, stock: 999 });
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body.message)).toContain("stock");
      expect(await stockOf(p.id)).toBe(4);
    });
  });

  describe("per-user order cap", () => {
    it(`the ${MAX_OPEN_ORDERS_PER_USER + 1}th pending order is 409 and takes no stock; a non-pending order frees a slot`, async () => {
      const p = await makeProduct({ stock: 100 });
      const u = h.user();
      const placed: Order[] = [];
      for (let i = 0; i < MAX_OPEN_ORDERS_PER_USER; i++) {
        const r = await place(u, orderPayload([{ productId: p.id, quantity: 1 }]));
        expect(r.status).toBe(201);
        placed.push(r.body as Order);
      }
      const over = await place(u, orderPayload([{ productId: p.id, quantity: 1 }]));
      expect(over.status).toBe(409);
      expect(over.body.message).toMatch(/pending orders/);
      expect(await stockOf(p.id)).toBe(100 - MAX_OPEN_ORDERS_PER_USER);

      await h.http().patch(`/api/orders/${placed[0]?.id}/status`).set("Authorization", adminAuth).send({ status: "confirmed" }).expect(200);
      expect((await place(u, orderPayload([{ productId: p.id, quantity: 1 }]))).status).toBe(201);
      // another user is unaffected
      expect((await place(h.user(), orderPayload([{ productId: p.id, quantity: 1 }]))).status).toBe(201);
    });

    it("simultaneous checkouts cannot exceed the cap", async () => {
      const p = await makeProduct({ stock: 100 });
      const u = h.user();
      const results = await Promise.all(Array.from({ length: MAX_OPEN_ORDERS_PER_USER + 3 }, () => place(u, orderPayload([{ productId: p.id, quantity: 1 }]))));
      expect(results.filter((r) => r.status === 201)).toHaveLength(MAX_OPEN_ORDERS_PER_USER);
      expect(results.filter((r) => r.status === 409)).toHaveLength(3);
      expect(await stockOf(p.id)).toBe(100 - MAX_OPEN_ORDERS_PER_USER);
      expect(await ordersOf(u.id)).toHaveLength(MAX_OPEN_ORDERS_PER_USER);
    });
  });

  describe("per-user appointment caps", () => {
    it("1 booking per day: a second one the same day is 409 (even in another slot); cancelling frees the day", async () => {
      const u = h.user();
      const first = (await book(u, { date: "2026-12-10", timeSlot: "09:00" })).body as Appointment;
      const second = await book(u, { date: "2026-12-10", timeSlot: "10:00" });
      expect(second.status).toBe(409);
      expect(second.body.message).toMatch(/2026-12-10/);
      await h.http().patch(`/api/appointments/${first.id}/cancel`).set("Authorization", await u.bearer()).expect(200);
      expect((await book(u, { date: "2026-12-10", timeSlot: "10:00" })).status).toBe(201);
    });

    it(`at most ${MAX_ACTIVE_APPOINTMENTS_PER_USER} pending/confirmed bookings overall; completing or cancelling frees one`, async () => {
      const u = h.user();
      const dates = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"];
      const made: Appointment[] = [];
      for (const date of dates.slice(0, MAX_ACTIVE_APPOINTMENTS_PER_USER)) {
        const r = await book(u, { date, timeSlot: "13:00" });
        expect(r.status).toBe(201);
        made.push(r.body as Appointment);
      }
      const over = await book(u, { date: "2026-12-17", timeSlot: "13:00" });
      expect(over.status).toBe(409);
      expect(over.body.message).toMatch(/upcoming bookings/);

      // in_progress no longer counts as pending/confirmed
      const first = made[0] as Appointment;
      await setAppt(first.id, "confirmed").then((r) => expect(r.status).toBe(200));
      await setAppt(first.id, "in_progress").then((r) => expect(r.status).toBe(200));
      expect((await book(u, { date: "2026-12-17", timeSlot: "13:00" })).status).toBe(201);
    });

    it("simultaneous bookings by one user cannot exceed the daily or the overall cap", async () => {
      const u = h.user();
      const sameDay = await Promise.all(["09:00", "10:00", "11:00", "13:00"].map((timeSlot) => book(u, { date: "2026-12-22", timeSlot })));
      expect(sameDay.filter((r) => r.status === 201)).toHaveLength(1);
      expect(sameDay.filter((r) => r.status === 409)).toHaveLength(3);

      const v = h.user();
      const dates = ["2026-12-23", "2026-12-24", "2026-12-26", "2026-12-28", "2026-12-29"];
      const many = await Promise.all(dates.map((date) => book(v, { date, timeSlot: "14:00" })));
      expect(many.filter((r) => r.status === 201)).toHaveLength(MAX_ACTIVE_APPOINTMENTS_PER_USER);
    });

    it("the user cap does not stop slot capacity from being enforced for other users", async () => {
      const date = "2026-12-30";
      await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(201));
      await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(201));
      await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(409));
    });
  });

  describe("GET /me/orders and /me/appointments", () => {
    it("return only the caller's records, even for an admin; /orders still shows all to admin", async () => {
      const p = await makeProduct({ stock: 50 });
      const alice = h.user();
      const o1 = (await place(alice, orderPayload([{ productId: p.id, quantity: 1 }]))).body as Order;
      const adminOrder = (await place(admin, orderPayload([{ productId: p.id, quantity: 1 }]))).body as Order;
      const a1 = (await book(alice, { date: "2027-01-01", timeSlot: "09:00" })).body as Appointment;
      const adminAppt = (await book(admin, { date: "2027-01-01", timeSlot: "10:00" })).body as Appointment;

      const aliceOrders = (await h.http().get("/api/me/orders").set("Authorization", await alice.bearer()).expect(200)).body as Order[];
      expect(aliceOrders.map((o) => o.id)).toEqual([o1.id]);

      const adminMine = (await h.http().get("/api/me/orders").set("Authorization", adminAuth).expect(200)).body as Order[];
      expect(adminMine.map((o) => o.id)).toEqual([adminOrder.id]);
      const adminAll = (await h.http().get("/api/orders").set("Authorization", adminAuth).expect(200)).body as Order[];
      expect(adminAll.map((o) => o.id)).toEqual(expect.arrayContaining([o1.id, adminOrder.id]));

      const aliceAppts = (await h.http().get("/api/me/appointments").set("Authorization", await alice.bearer()).expect(200)).body as Appointment[];
      expect(aliceAppts.map((a) => a.id)).toEqual([a1.id]);
      const adminApptsMine = (await h.http().get("/api/me/appointments").set("Authorization", adminAuth).expect(200)).body as Appointment[];
      expect(adminApptsMine.map((a) => a.id)).toEqual([adminAppt.id]);
    });

    it("empty list for a new user; 401 without a token", async () => {
      const u = h.user();
      expect((await h.http().get("/api/me/orders").set("Authorization", await u.bearer()).expect(200)).body).toEqual([]);
      expect((await h.http().get("/api/me/appointments").set("Authorization", await u.bearer()).expect(200)).body).toEqual([]);
      await h.http().get("/api/me/orders").expect(401);
      await h.http().get("/api/me/appointments").expect(401);
    });
  });

  describe("status transitions", () => {
    const orderIn = async (status?: string): Promise<{ order: Order; product: Product }> => {
      const product = await makeProduct({ stock: 10 });
      const order = (await place(h.user(), orderPayload([{ productId: product.id, quantity: 2 }]))).body as Order;
      for (const s of status ? ({ shipped: ["confirmed", "shipped"], completed: ["confirmed", "shipped", "completed"] } as Record<string, string[]>)[status] ?? [status] : []) {
        await setOrder(order.id, s).then((r) => expect(r.status).toBe(200));
      }
      return { order, product };
    };

    it("order: forbidden jumps are 409 and change nothing", async () => {
      const { order, product } = await orderIn();
      await setOrder(order.id, "completed").then((r) => expect(r.status).toBe(409)); // pending -> completed
      await setOrder(order.id, "pending").then((r) => expect(r.status).toBe(409)); // same status
      expect(await stockOf(product.id)).toBe(8);
      const reread = await h.http().get(`/api/orders/${order.id}`).set("Authorization", adminAuth);
      expect(reread.body.status).toBe("pending");
      expect(reread.body.timeline).toHaveLength(1);
    });

    it("order: cancelling a shipped order is refused and does NOT restore stock", async () => {
      const { order, product } = await orderIn("shipped");
      const res = await setOrder(order.id, "cancelled");
      expect(res.status).toBe(409);
      expect(await stockOf(product.id)).toBe(8);
    });

    it("order: cancelling a completed order is refused", async () => {
      const { order, product } = await orderIn("completed");
      await setOrder(order.id, "cancelled").then((r) => expect(r.status).toBe(409));
      expect(await stockOf(product.id)).toBe(8);
    });

    it("order: confirmed/processing may still cancel, restoring stock once", async () => {
      const { order, product } = await orderIn("confirmed");
      await setOrder(order.id, "processing").then((r) => expect(r.status).toBe(200));
      await setOrder(order.id, "cancelled").then((r) => expect(r.status).toBe(200));
      expect(await stockOf(product.id)).toBe(10);
      await setOrder(order.id, "cancelled").then((r) => expect(r.status).toBe(409));
      expect(await stockOf(product.id)).toBe(10);
    });

    it("appointment: forbidden jumps are 409 (pending->completed, completed->anything, same status)", async () => {
      const u = h.user();
      const a = (await book(u, { date: "2026-12-10", timeSlot: "14:00" })).body as Appointment;
      await setAppt(a.id, "completed").then((r) => expect(r.status).toBe(409));
      await setAppt(a.id, "in_progress").then((r) => expect(r.status).toBe(409));
      await setAppt(a.id, "pending").then((r) => expect(r.status).toBe(409));
      for (const s of ["confirmed", "in_progress", "completed"]) await setAppt(a.id, s).then((r) => expect(r.status).toBe(200));
      await setAppt(a.id, "cancelled").then((r) => expect(r.status).toBe(409));
      await setAppt(a.id, "confirmed").then((r) => expect(r.status).toBe(409));
    });
  });

  describe("order totals and expectedTotal", () => {
    it("subtotal above MAX_ORDER_SUBTOTAL is 400 and takes no stock; exactly at the cap is fine", async () => {
      const big = await makeProduct({ price: 25_000, stock: 100 });
      const tooMuch = await place(h.user(), orderPayload([{ productId: big.id, quantity: 100 }])); // 2,500,000
      expect(tooMuch.status).toBe(400);
      expect(await stockOf(big.id)).toBe(100);

      const exact = await makeProduct({ price: MAX_ORDER_SUBTOTAL / 100, stock: 100 });
      const ok = await place(h.user(), orderPayload([{ productId: exact.id, quantity: 100 }]));
      expect(ok.status).toBe(201);
      expect(ok.body.subtotal).toBe(MAX_ORDER_SUBTOTAL);
      const over = await makeProduct({ price: MAX_ORDER_SUBTOTAL / 100 + 1, stock: 100 });
      expect((await place(h.user(), orderPayload([{ productId: over.id, quantity: 100 }]))).status).toBe(400);
    });

    it("expectedTotal matching the server total is accepted (incl. shipping)", async () => {
      const p = await makeProduct({ price: 200, stock: 10 });
      const res = await place(h.user(), orderPayload([{ productId: p.id, quantity: 1 }], { expectedTotal: 250 }));
      expect(res.status).toBe(201);
      expect(res.body.total).toBe(250);
    });

    it("expectedTotal that differs -> 409 'prices changed', nothing persisted or decremented", async () => {
      const a = await makeProduct({ price: 200, stock: 10 });
      const b = await makeProduct({ price: 300, stock: 10 });
      const u = h.user();
      // the customer saw 200 + 50 shipping = 250, then the price rose
      await h
        .http()
        .put(`/api/products/${a.id}`)
        .set("Authorization", adminAuth)
        .send({ name: a.name, brand: a.brand, category: a.category, price: 400 })
        .expect(200);
      const res = await place(u, orderPayload([{ productId: a.id, quantity: 1 }, { productId: b.id, quantity: 1 }], { expectedTotal: 550 }));
      expect(res.status).toBe(409);
      expect(res.body.message).toBe("Prices changed since you added these items. Please review your cart.");
      expect(await stockOf(a.id)).toBe(10);
      expect(await stockOf(b.id)).toBe(10);
      expect(await ordersOf(u.id)).toHaveLength(0);
    });

    it.each([[-1], [1.5], ["250"]])("expectedTotal %j is a 400", async (expectedTotal) => {
      const p = await makeProduct({ stock: 5 });
      expect((await place(h.user(), orderPayload([{ productId: p.id, quantity: 1 }], { expectedTotal }))).status).toBe(400);
    });
  });
});

describe("TRUST_PROXY handling", () => {
  it("parseTrustProxy accepts integers and rejects everything else", () => {
    expect(parseTrustProxy(undefined)).toBe(0);
    expect(parseTrustProxy("")).toBe(0);
    expect(parseTrustProxy("0")).toBe(0);
    expect(parseTrustProxy("1")).toBe(1);
    expect(parseTrustProxy(" 2 ")).toBe(2);
    for (const bad of ["true", "yes", "-1", "1.5", "loopback", "100"]) expect(() => parseTrustProxy(bad), bad).toThrow(/TRUST_PROXY/);
  });

  @Controller("ping")
  class PingController {
    @Get()
    ping(): string {
      return "pong";
    }
  }
  @Module({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true })], controllers: [PingController] })
  class MiniModule {}

  const withEnv = async (env: Record<string, string | undefined>, fn: () => Promise<void>): Promise<void> => {
    const keys = Object.keys(env);
    const prev = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) {
      if (env[k] === undefined) delete process.env[k];
      else process.env[k] = env[k];
    }
    try {
      await fn();
    } finally {
      for (const k of keys) {
        if (prev[k] === undefined) delete process.env[k];
        else process.env[k] = prev[k];
      }
    }
  };
  const boot = async (): Promise<NestExpressApplication> => {
    const moduleRef = await Test.createTestingModule({ imports: [MiniModule] }).compile();
    const app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    return app;
  };

  it("an invalid TRUST_PROXY makes startup throw", async () => {
    await withEnv({ TRUST_PROXY: "true", NODE_ENV: "production" }, async () => {
      await expect(boot()).rejects.toThrow(/TRUST_PROXY/);
    });
  });

  it("warns at startup when NODE_ENV=production and TRUST_PROXY is unset; stays quiet otherwise", async () => {
    const warnings: string[] = [];
    const original = Logger.prototype.warn;
    Logger.prototype.warn = function (message: unknown): void {
      warnings.push(String(message));
    };
    try {
      await withEnv({ TRUST_PROXY: undefined, NODE_ENV: "production" }, async () => {
        await (await boot()).close();
      });
      expect(warnings.some((w) => w.includes("TRUST_PROXY is not set"))).toBe(true);

      warnings.length = 0;
      await withEnv({ TRUST_PROXY: "1", NODE_ENV: "production" }, async () => {
        await (await boot()).close();
      });
      await withEnv({ TRUST_PROXY: undefined, NODE_ENV: "development" }, async () => {
        await (await boot()).close();
      });
      expect(warnings.filter((w) => w.includes("TRUST_PROXY"))).toEqual([]);
    } finally {
      Logger.prototype.warn = original;
    }
  });

  it("TRUST_PROXY=1 makes the limiter use X-Forwarded-For; without it the header is ignored", async () => {
    // Observable through req.ip on a tiny app is awkward; assert via Express setting instead.
    await withEnv({ TRUST_PROXY: "1", NODE_ENV: "test" }, async () => {
      const app = await boot();
      expect(app.getHttpAdapter().getInstance().get("trust proxy")).toBe(1);
      await app.close();
    });
    await withEnv({ TRUST_PROXY: undefined, NODE_ENV: "test" }, async () => {
      const app = await boot();
      expect(app.getHttpAdapter().getInstance().get("trust proxy")).toBeFalsy();
      await app.close();
    });
  });
});
