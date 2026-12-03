import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, type CreateOrderInput, type Order, type Product, type ProductInput } from "@fixxy/shared";
import { createHarness, randomId, type Harness, type TestUser } from "../testutil/app.js";

const MISSING = "NoSuchProduct0000001";

describe("orders (e2e)", () => {
  let h: Harness;
  let admin: TestUser;
  let adminAuth: string;

  const makeProduct = async (over: Partial<ProductInput> = {}): Promise<Product> => {
    const res = await h
      .http()
      .post("/api/products")
      .set("Authorization", adminAuth)
      .send({ name: "Part", brand: "Bosch", category: "parts", price: 500, stock: 10, ...over })
      .expect(201);
    return res.body as Product;
  };
  const stockOf = async (id: string): Promise<number> => ((await h.get("products", id))?.["stock"] as number | undefined) ?? -1;
  const body = (items: CreateOrderInput["items"], over: Partial<CreateOrderInput> = {}): CreateOrderInput => ({
    shippingName: "Somchai Jaidee",
    shippingPhone: "081-234-5678",
    shippingAddress: "99/1 Sukhumvit Rd, Bangkok 10110",
    paymentMethod: "cod",
    items,
    ...over,
  });
  const place = async (u: TestUser, payload: unknown) =>
    h.http().post("/api/orders").set("Authorization", await u.bearer()).send(payload as object);
  const setStatus = async (id: string, status: string, note?: string) =>
    h.http().patch(`/api/orders/${id}/status`).set("Authorization", adminAuth).send({ status, ...(note ? { note } : {}) });
  const orderCount = async (): Promise<number> => (await h.all("orders")).length;

  beforeAll(async () => {
    h = await createHarness();
    admin = await h.admin();
    adminAuth = await admin.bearer();
  });
  afterAll(async () => {
    await h.close();
  });

  describe("creating an order", () => {
    it("prices from the DB, adds shipping, decrements stock, writes the first timeline event", async () => {
      const a = await makeProduct({ name: "A", price: 300, stock: 10 });
      const b = await makeProduct({ name: "B", price: 120, stock: 5, imageUrl: "/image/product_2.png" });
      const u = h.user("buyer@example.com");
      const res = await place(u, body([{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 1 }]));
      expect(res.status).toBe(201);
      const order = res.body as Order;

      expect(order.code).toMatch(/^FX-[A-Z2-9]{6}$/);
      expect(order).toMatchObject({
        userId: u.id,
        customerEmail: "buyer@example.com",
        shippingName: "Somchai Jaidee",
        paymentMethod: "cod",
        subtotal: 720,
        shippingFee: SHIPPING_FEE,
        total: 770,
        status: "pending",
      });
      expect(order.items).toEqual([
        { productId: a.id, name: "A", brand: "Bosch", imageUrl: "/image/no_image.png", price: 300, quantity: 2 },
        { productId: b.id, name: "B", brand: "Bosch", imageUrl: "/image/product_2.png", price: 120, quantity: 1 },
      ]);
      expect(order.timeline).toEqual([{ status: "pending", at: h.clock.now().toISOString(), note: null }]);
      expect(await stockOf(a.id)).toBe(8);
      expect(await stockOf(b.id)).toBe(4);
    });

    it("shipping is free at or above the threshold", async () => {
      const p = await makeProduct({ price: FREE_SHIPPING_THRESHOLD, stock: 3 });
      const res = await place(h.user(), body([{ productId: p.id, quantity: 1 }]));
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ subtotal: FREE_SHIPPING_THRESHOLD, shippingFee: 0, total: FREE_SHIPPING_THRESHOLD });
    });

    it("merges duplicate lines for the same product", async () => {
      const p = await makeProduct({ price: 100, stock: 10 });
      const res = await place(h.user(), body([{ productId: p.id, quantity: 2 }, { productId: p.id, quantity: 3 }]));
      expect(res.status).toBe(201);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0]).toMatchObject({ quantity: 5, price: 100 });
      expect(await stockOf(p.id)).toBe(5);
    });

    it("a later price change affects new orders only; the old order keeps its snapshot", async () => {
      const p = await makeProduct({ price: 200, stock: 10 });
      const u = h.user();
      const first = (await place(u, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      await h
        .http()
        .put(`/api/products/${p.id}`)
        .set("Authorization", adminAuth)
        .send({ name: p.name, brand: p.brand, category: p.category, price: 260 })
        .expect(200);
      const second = (await place(u, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      expect(first.items[0]?.price).toBe(200);
      expect(second.items[0]?.price).toBe(260);
      const reread = await h.http().get(`/api/orders/${first.id}`).set("Authorization", await u.bearer()).expect(200);
      expect(reread.body.items[0].price).toBe(200);
    });

    describe("price tampering", () => {
      it("client-supplied prices/totals are rejected (400) and nothing is persisted or decremented", async () => {
        const p = await makeProduct({ price: 1000, stock: 10 });
        const before = await orderCount();
        const u = h.user();

        const itemPrice = await place(u, body([{ productId: p.id, quantity: 1, price: 1 } as never]));
        expect(itemPrice.status).toBe(400);
        expect(JSON.stringify(itemPrice.body.message)).toContain("price");

        for (const extra of [{ total: 1 }, { subtotal: 1 }, { shippingFee: 0 }, { userId: "someoneElse" }, { status: "completed" }]) {
          const res = await place(u, { ...body([{ productId: p.id, quantity: 1 }]), ...extra });
          expect(res.status).toBe(400);
        }
        expect(await orderCount()).toBe(before);
        expect(await stockOf(p.id)).toBe(10);
      });

      it("the order always carries the DB price and the authenticated user, whatever the client says", async () => {
        const p = await makeProduct({ price: 1000, stock: 10 });
        const u = h.user();
        const res = await place(u, body([{ productId: p.id, quantity: 1 }]));
        expect(res.body).toMatchObject({ subtotal: 1000, total: 1050, userId: u.id });
      });
    });

    describe("stock", () => {
      it("409 when a product lacks stock; stock and orders untouched", async () => {
        const p = await makeProduct({ name: "Scarce", stock: 2 });
        const before = await orderCount();
        const res = await place(h.user(), body([{ productId: p.id, quantity: 3 }]));
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({ statusCode: 409 });
        expect(res.body.message).toContain("Scarce");
        expect(await stockOf(p.id)).toBe(2);
        expect(await orderCount()).toBe(before);
      });

      it("ordering exactly the remaining stock works and leaves 0", async () => {
        const p = await makeProduct({ stock: 2 });
        await place(h.user(), body([{ productId: p.id, quantity: 2 }])).then((r) => expect(r.status).toBe(201));
        expect(await stockOf(p.id)).toBe(0);
        await place(h.user(), body([{ productId: p.id, quantity: 1 }])).then((r) => expect(r.status).toBe(409));
      });

      it("is all-or-nothing: a failing line rolls back decrements already made for earlier lines", async () => {
        const ok = await makeProduct({ name: "Plenty", stock: 10 });
        const low = await makeProduct({ name: "Nearly Gone", stock: 1 });
        // Try both orders of lines (the service locks in id order, so the failure can come before or after).
        for (const items of [
          [{ productId: ok.id, quantity: 4 }, { productId: low.id, quantity: 2 }],
          [{ productId: low.id, quantity: 2 }, { productId: ok.id, quantity: 4 }],
        ]) {
          const res = await place(h.user(), body(items));
          expect(res.status).toBe(409);
          expect(await stockOf(ok.id)).toBe(10);
          expect(await stockOf(low.id)).toBe(1);
        }
      });

      it("two simultaneous orders for the last unit: exactly one 201, one 409, stock 0", async () => {
        const p = await makeProduct({ stock: 1 });
        const [r1, r2] = await Promise.all([
          place(h.user(), body([{ productId: p.id, quantity: 1 }])),
          place(h.user(), body([{ productId: p.id, quantity: 1 }])),
        ]);
        expect([r1.status, r2.status].sort()).toEqual([201, 409]);
        expect(await stockOf(p.id)).toBe(0);
      });

      it("unknown product -> 400, and nothing is decremented", async () => {
        const p = await makeProduct({ stock: 5 });
        const res = await place(h.user(), body([{ productId: p.id, quantity: 1 }, { productId: MISSING, quantity: 1 }]));
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("not found");
        expect(await stockOf(p.id)).toBe(5);
      });
    });

    describe("product ids are case-sensitive Firestore ids", () => {
      it("works with mixed-case ids; a differently-cased id is a different (unknown) product, never merged", async () => {
        const p = await makeProduct({ price: 100, stock: 20 });
        expect(p.id).toMatch(/[a-z]/);
        expect(p.id).toMatch(/[A-Z0-9]/);
        const ok = await place(h.user(), body([{ productId: p.id, quantity: 2 }, { productId: p.id, quantity: 3 }]));
        expect(ok.status).toBe(201);
        expect(ok.body.items).toEqual([expect.objectContaining({ productId: p.id, quantity: 5 })]);
        const swapped = p.id.split("").map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join("");
        const bad = await place(h.user(), body([{ productId: swapped, quantity: 1 }]));
        expect(bad.status).toBe(400);
        expect(bad.body.message).toContain("not found");
        expect(await stockOf(p.id)).toBe(15);
      });

      it("rejects ids that are not path-safe", async () => {
        for (const productId of ["a/b", "has space", "x".repeat(129), ""]) {
          const res = await place(h.user(), body([{ productId, quantity: 1 }]));
          expect(res.status, productId).toBe(400);
        }
      });
    });

    describe("validation", () => {
      let pid: string;
      beforeAll(async () => {
        pid = (await makeProduct({ stock: 1000 })).id;
      });
      const ok = (): CreateOrderInput => body([{ productId: pid, quantity: 1 }]);
      const cases: [string, () => unknown][] = [
        ["empty items", () => ({ ...ok(), items: [] })],
        ["missing items", () => ({ ...ok(), items: undefined })],
        ["more than 50 lines", () => ({ ...ok(), items: Array.from({ length: 51 }, () => ({ productId: pid, quantity: 1 })) })],
        ["quantity 0", () => body([{ productId: pid, quantity: 0 }])],
        ["quantity above 100", () => body([{ productId: pid, quantity: 101 }])],
        ["fractional quantity", () => body([{ productId: pid, quantity: 1.5 }])],
        ["string quantity", () => body([{ productId: pid, quantity: "2" as never }])],
        ["non-id productId", () => body([{ productId: "a b", quantity: 1 }])],
        ["missing payment method", () => ({ ...ok(), paymentMethod: undefined })],
        ["unknown payment method", () => ({ ...ok(), paymentMethod: "bitcoin" })],
        ["blank shipping name", () => ({ ...ok(), shippingName: "   " })],
        ["bad phone", () => ({ ...ok(), shippingPhone: "abc" })],
        ["blank address", () => ({ ...ok(), shippingAddress: "" })],
        ["address too long", () => ({ ...ok(), shippingAddress: "x".repeat(501) })],
      ];
      it.each(cases)("rejects %s with 400", async (_label, make) => {
        const res = await place(h.user(), make());
        expect(res.status).toBe(400);
      });

      it("duplicate lines summing above 100 -> 400", async () => {
        const res = await place(h.user(), body([{ productId: pid, quantity: 60 }, { productId: pid, quantity: 60 }]));
        expect(res.status).toBe(400);
      });
    });
  });

  describe("reading orders", () => {
    it("customers see only their own orders (newest first); admin sees all; others get 404 on GET :id", async () => {
      const p = await makeProduct({ stock: 50 });
      const alice = h.user("alice@example.com");
      const bob = h.user("bob@example.com");
      h.clock.set(new Date("2026-12-02T03:30:00Z"));
      const a1 = (await place(alice, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      h.clock.set(new Date("2026-12-02T04:30:00Z"));
      const a2 = (await place(alice, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      const b1 = (await place(bob, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      h.clock.set(new Date("2026-12-02T03:30:00Z"));

      const mine = await h.http().get("/api/orders").set("Authorization", await alice.bearer()).expect(200);
      const ids = (mine.body as Order[]).map((o) => o.id);
      expect(ids).toEqual([a2.id, a1.id]);
      expect(ids).not.toContain(b1.id);

      const all = await h.http().get("/api/orders").set("Authorization", adminAuth).expect(200);
      expect((all.body as Order[]).map((o) => o.id)).toEqual(expect.arrayContaining([a1.id, a2.id, b1.id]));

      await h.http().get(`/api/orders/${a1.id}`).set("Authorization", await alice.bearer()).expect(200);
      await h.http().get(`/api/orders/${a1.id}`).set("Authorization", await bob.bearer()).expect(404);
      await h.http().get(`/api/orders/${a1.id}`).set("Authorization", adminAuth).expect(200);
      await h.http().get(`/api/orders/${MISSING}`).set("Authorization", adminAuth).expect(404);
    });
  });

  describe("legacy documents written by the old Vue app", () => {
    const legacyOrder = (userId: string, over: Record<string, unknown> = {}) => ({
      userId,
      customerEmail: "old@example.com",
      shippingName: "Old Customer",
      shippingPhone: "0811111111",
      shippingAddress: "1 Old Rd",
      paymentMethod: "cod",
      items: [{ id: "LegacyProd0000000001", name: "Old Part", brand: "OldBrand", price: 400, quantity: 2 }],
      subtotal: 800,
      shippingFee: 50,
      total: 850,
      status: "pending",
      createdAt: Timestamp.fromDate(new Date("2025-06-01T09:00:00Z")),
      ...over,
    });

    it("reads items {id} as productId, derives the code, synthesises the timeline, converts Timestamps", async () => {
      const u = h.user();
      await h.put("orders", "LegacyOrderAbCdEf1234", legacyOrder(u.id));
      const res = await h.http().get("/api/orders/LegacyOrderAbCdEf1234").set("Authorization", await u.bearer()).expect(200);
      expect(res.body).toEqual({
        id: "LegacyOrderAbCdEf1234",
        code: "FX-EF1234",
        userId: u.id,
        customerEmail: "old@example.com",
        shippingName: "Old Customer",
        shippingPhone: "0811111111",
        shippingAddress: "1 Old Rd",
        paymentMethod: "cod",
        items: [{ productId: "LegacyProd0000000001", name: "Old Part", brand: "OldBrand", imageUrl: "/image/no_image.png", price: 400, quantity: 2 }],
        subtotal: 800,
        shippingFee: 50,
        total: 850,
        status: "pending",
        timeline: [{ status: "pending", at: "2025-06-01T09:00:00.000Z", note: null }],
        createdAt: "2025-06-01T09:00:00.000Z",
        updatedAt: "2025-06-01T09:00:00.000Z",
      });
    });

    it("legacy orders show up in /me/orders (newest first) and in the admin list", async () => {
      const u = h.user();
      await h.put("orders", "LegacyOrderOlder000001", legacyOrder(u.id, { createdAt: Timestamp.fromDate(new Date("2025-01-01T00:00:00Z")) }));
      await h.put("orders", "LegacyOrderNewer000001", legacyOrder(u.id));
      const mine = (await h.http().get("/api/me/orders").set("Authorization", await u.bearer()).expect(200)).body as Order[];
      expect(mine.map((o) => o.id)).toEqual(["LegacyOrderNewer000001", "LegacyOrderOlder000001"]);
      const all = (await h.http().get("/api/orders").set("Authorization", adminAuth).expect(200)).body as Order[];
      expect(all.map((o) => o.id)).toEqual(expect.arrayContaining(mine.map((o) => o.id)));
    });

    it("a legacy order status change appends to a synthesised timeline and does NOT restore stock it never took", async () => {
      const product = await makeProduct({ stock: 7 });
      const u = h.user();
      await h.put("orders", "LegacyOrderCancel00001", legacyOrder(u.id, { items: [{ id: product.id, name: "x", brand: "y", price: 1, quantity: 3 }] }));
      const res = await setStatus("LegacyOrderCancel00001", "cancelled", "legacy cancel");
      expect(res.status).toBe(200);
      expect(res.body.timeline).toEqual([
        { status: "pending", at: "2025-06-01T09:00:00.000Z", note: null },
        { status: "cancelled", at: h.clock.now().toISOString(), note: "legacy cancel" },
      ]);
      expect(await stockOf(product.id)).toBe(7);
    });

    it("an order with an unknown or missing status reads as pending, and missing fields get defaults", async () => {
      const u = h.user();
      await h.put("orders", "LegacyOrderOdd0000001", { userId: u.id, status: "weird", createdAt: Timestamp.fromDate(new Date("2025-06-01T09:00:00Z")) });
      const res = await h.http().get("/api/orders/LegacyOrderOdd0000001").set("Authorization", await u.bearer()).expect(200);
      expect(res.body).toMatchObject({ status: "pending", items: [], paymentMethod: "cod", subtotal: 0, total: 0, customerEmail: "" });
    });
  });

  describe("admin status changes", () => {
    it("appends { status, at, note } to the timeline", async () => {
      const p = await makeProduct({ stock: 5 });
      const o = (await place(h.user(), body([{ productId: p.id, quantity: 1 }]))).body as Order;
      h.clock.set(new Date("2026-12-02T05:00:00Z"));
      const res = await setStatus(o.id, "confirmed", "Payment received");
      h.clock.set(new Date("2026-12-02T03:30:00Z"));
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("confirmed");
      expect(res.body.timeline).toEqual([
        { status: "pending", at: "2026-12-02T03:30:00.000Z", note: null },
        { status: "confirmed", at: "2026-12-02T05:00:00.000Z", note: "Payment received" },
      ]);
      expect(res.body.items).toHaveLength(1);
    });

    it("rejects unknown statuses and unknown orders", async () => {
      const p = await makeProduct({ stock: 5 });
      const o = (await place(h.user(), body([{ productId: p.id, quantity: 1 }]))).body as Order;
      await setStatus(o.id, "teleported").then((r) => expect(r.status).toBe(400));
      await setStatus(MISSING, "confirmed").then((r) => expect(r.status).toBe(404));
      await setStatus("nope", "confirmed").then((r) => expect(r.status).toBe(404));
    });

    it("customers cannot change status, not even of their own order", async () => {
      const p = await makeProduct({ stock: 5 });
      const u = h.user();
      const o = (await place(u, body([{ productId: p.id, quantity: 1 }]))).body as Order;
      await h
        .http()
        .patch(`/api/orders/${o.id}/status`)
        .set("Authorization", await u.bearer())
        .send({ status: "cancelled" })
        .expect(403);
      expect(await stockOf(p.id)).toBe(4);
    });

    describe("cancelling", () => {
      it("restores stock exactly once", async () => {
        const a = await makeProduct({ name: "CA", stock: 10 });
        const b = await makeProduct({ name: "CB", stock: 7 });
        const o = (await place(h.user(), body([{ productId: a.id, quantity: 3 }, { productId: b.id, quantity: 2 }]))).body as Order;
        expect(await stockOf(a.id)).toBe(7);
        expect(await stockOf(b.id)).toBe(5);

        const cancelled = await setStatus(o.id, "cancelled", "Customer request");
        expect(cancelled.status).toBe(200);
        expect(cancelled.body.status).toBe("cancelled");
        expect(cancelled.body.timeline.at(-1)).toMatchObject({ status: "cancelled", note: "Customer request" });
        expect(await stockOf(a.id)).toBe(10);
        expect(await stockOf(b.id)).toBe(7);

        // second cancel is refused and must not restore again
        const again = await setStatus(o.id, "cancelled");
        expect(again.status).toBe(409);
        expect(await stockOf(a.id)).toBe(10);
        expect(await stockOf(b.id)).toBe(7);
      });

      it("cancelled is terminal (no reopening)", async () => {
        const p = await makeProduct({ stock: 5 });
        const o = (await place(h.user(), body([{ productId: p.id, quantity: 1 }]))).body as Order;
        await setStatus(o.id, "cancelled").then((r) => expect(r.status).toBe(200));
        await setStatus(o.id, "confirmed").then((r) => expect(r.status).toBe(409));
        const reread = await h.http().get(`/api/orders/${o.id}`).set("Authorization", adminAuth).expect(200);
        expect(reread.body.status).toBe("cancelled");
        expect(await stockOf(p.id)).toBe(5);
      });

      it("two simultaneous cancels restore stock once: one 200, one 409", async () => {
        const p = await makeProduct({ stock: 10 });
        const o = (await place(h.user(), body([{ productId: p.id, quantity: 4 }]))).body as Order;
        expect(await stockOf(p.id)).toBe(6);
        const [r1, r2] = await Promise.all([setStatus(o.id, "cancelled"), setStatus(o.id, "cancelled")]);
        expect([r1.status, r2.status].sort()).toEqual([200, 409]);
        expect(await stockOf(p.id)).toBe(10);
      });

      it("non-cancel transitions never touch stock", async () => {
        const p = await makeProduct({ stock: 10 });
        const o = (await place(h.user(), body([{ productId: p.id, quantity: 4 }]))).body as Order;
        for (const s of ["confirmed", "processing", "shipped", "completed"]) {
          await setStatus(o.id, s).then((r) => expect(r.status).toBe(200));
        }
        expect(await stockOf(p.id)).toBe(6);
      });

      it("still works when a product on the order was deleted meanwhile", async () => {
        const keep = await makeProduct({ stock: 10 });
        const gone = await makeProduct({ stock: 10 });
        const o = (await place(h.user(), body([{ productId: keep.id, quantity: 1 }, { productId: gone.id, quantity: 1 }]))).body as Order;
        await h.http().delete(`/api/products/${gone.id}`).set("Authorization", adminAuth).expect(200);
        await setStatus(o.id, "cancelled").then((r) => expect(r.status).toBe(200));
        expect(await stockOf(keep.id)).toBe(10);
        expect(((await h.get("orders", o.id))?.["items"] as unknown[]).length).toBe(2); // history survives the product deletion
      });
    });
  });
});
