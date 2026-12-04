import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Product, ProductInput } from "@fixxy/shared";
import { Timestamp } from "firebase-admin/firestore";
import { DEFAULT_NOW, createHarness, randomId, type Harness, type TestUser } from "../testutil/app.js";

const MISSING = "NoSuchProduct0000001";

const input = (over: Partial<ProductInput> = {}): ProductInput => ({
  name: "Brake Pad Set",
  brand: "Bosch",
  category: "parts",
  price: 1290,
  stock: 10,
  ...over,
});

const withoutStock = (over: Partial<ProductInput> = {}): Omit<ProductInput, "stock"> => {
  const { stock: _stock, ...rest } = input(over);
  return rest;
};

describe("products (e2e)", () => {
  let h: Harness;
  let admin: TestUser;
  let adminAuth: string;
  let customerAuth: string;

  let tick = 0;
  const create = async (over: Partial<ProductInput> = {}): Promise<Product> => {
    h.clock.set(new Date(DEFAULT_NOW.getTime() + ++tick * 1000)); // distinct createdAt per product
    const res = await h.http().post("/api/products").set("Authorization", adminAuth).send(input(over)).expect(201);
    return res.body as Product;
  };

  beforeAll(async () => {
    h = await createHarness();
    admin = await h.admin();
    adminAuth = await admin.bearer();
    customerAuth = await h.user().bearer();
  });
  afterAll(async () => {
    await h.close();
  });

  describe("create / read / update / delete", () => {
    it("POST creates a product with defaults and the full Product shape", async () => {
      const p = await create({ name: "  Oil Filter  " });
      expect(p).toMatchObject({
        name: "Oil Filter", // trimmed
        brand: "Bosch",
        category: "parts",
        price: 1290,
        originalPrice: null,
        imageUrl: "/image/no_image.png",
        description: "",
        isSale: false,
        stock: 10,
      });
      expect(p.id).toMatch(/^[A-Za-z0-9]{20}$/); // Firestore auto-id
      expect(new Date(p.createdAt).toISOString()).toBe(p.createdAt);
      expect(new Date(p.updatedAt).toISOString()).toBe(p.updatedAt);
    });

    it("GET /products/:id is public and returns the product", async () => {
      const p = await create({ name: "Public Read" });
      const res = await h.http().get(`/api/products/${p.id}`).expect(200);
      expect(res.body).toEqual(p);
    });

    it("GET /products/:id is 404 for unknown and malformed ids", async () => {
      await h.http().get(`/api/products/${MISSING}`).expect(404);
      await h.http().get("/api/products/not%20an%20id").expect(404);
    });

    it("PUT replaces the product except stock (omitted optionals reset to defaults)", async () => {
      const p = await create({ name: "Before", isSale: true, originalPrice: 2000, price: 1500, description: "old", stock: 7 });
      const { stock: _stock, ...update } = input({ name: "After", price: 999 });
      const res = await h.http().put(`/api/products/${p.id}`).set("Authorization", adminAuth).send(update).expect(200);
      expect(res.body).toMatchObject({ id: p.id, name: "After", price: 999, stock: 7, isSale: false, originalPrice: null, description: "" });
      expect(res.body.createdAt).toBe(p.createdAt);
      expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(p.updatedAt).getTime());
    });

    it("PUT on a missing product is 404", async () => {
      await h.http().put(`/api/products/${MISSING}`).set("Authorization", adminAuth).send(withoutStock()).expect(404);
    });

    it("DELETE removes the product and returns { id }", async () => {
      const p = await create({ name: "To Delete" });
      const res = await h.http().delete(`/api/products/${p.id}`).set("Authorization", adminAuth).expect(200);
      expect(res.body).toEqual({ id: p.id });
      await h.http().get(`/api/products/${p.id}`).expect(404);
      await h.http().delete(`/api/products/${p.id}`).set("Authorization", adminAuth).expect(404);
    });

    it("customers cannot create, update or delete", async () => {
      const p = await create({ name: "Protected" });
      await h.http().post("/api/products").set("Authorization", customerAuth).send(input()).expect(403);
      await h.http().put(`/api/products/${p.id}`).set("Authorization", customerAuth).send(withoutStock()).expect(403);
      await h.http().delete(`/api/products/${p.id}`).set("Authorization", customerAuth).expect(403);
      await h.http().get(`/api/products/${p.id}`).expect(200);
    });
  });

  describe("validation", () => {
    const bad: [string, Record<string, unknown>][] = [
      ["missing name", { name: undefined }],
      ["empty name", { name: "   " }],
      ["unknown category", { category: "engines" }],
      ["zero price", { price: 0 }],
      ["negative price", { price: -5 }],
      ["fractional price", { price: 10.5 }],
      ["string price", { price: "10" }],
      ["price above the cap", { price: 10_000_000 }],
      ["negative stock", { stock: -1 }],
      ["fractional stock", { stock: 1.5 }],
      ["originalPrice not above price", { price: 100, originalPrice: 100 }],
      ["data: URI image", { imageUrl: "data:image/png;base64,AAAA" }],
      ["protocol-relative image", { imageUrl: "//evil.example/x.png" }],
      ["javascript: image", { imageUrl: "javascript:alert(1)" }],
      ["local image with a query string", { imageUrl: "/image/a.png?x=1" }],
      ["local image with a fragment", { imageUrl: "/image/a.png#frag" }],
      ["local image with a backslash", { imageUrl: "/\\evil.example/a.png" }],
      ["non-boolean isSale", { isSale: "yes" }],
      ["extra property", { id: "abc" }],
    ];
    it.each(bad)("rejects %s with 400", async (_label, patch) => {
      const res = await h
        .http()
        .post("/api/products")
        .set("Authorization", adminAuth)
        .send({ ...input(), ...patch });
      expect(res.status).toBe(400);
    });

    it("accepts site paths and https image URLs", async () => {
      await create({ imageUrl: "/image/product_2.png" });
      await create({ imageUrl: "https://cdn.example.com/p.png" });
    });
  });

  describe("list, filters and sorting", () => {
    let names: (res: { body: Product[] }) => string[];
    beforeAll(async () => {
      names = (res) => res.body.map((p) => p.name);
      // Distinct prefix so we only look at these rows regardless of other tests' data.
      await create({ name: "ZZ Alpha Pad", brand: "Bosch", category: "parts", price: 300, stock: 5 });
      await create({ name: "ZZ beta Oil", brand: "Castrol", category: "oil-fluids", price: 900, originalPrice: 1200, isSale: true, stock: 5 });
      await create({ name: "ZZ Gamma Tyre", brand: "Michelin", category: "tires-wheels", price: 3400, stock: 5 });
      await create({ name: "ZZ Delta 100% Wiper", brand: "bosch", category: "accessories", price: 150, description: "Fits most sedans", stock: 5 });
    });

    const list = (query: Record<string, string>) => h.http().get("/api/products").query({ q: "ZZ", ...query });

    it("is public and returns an array of Products", async () => {
      const res = await h.http().get("/api/products").expect(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0]).toHaveProperty("imageUrl");
    });

    it("default sort is newest first", async () => {
      const res = await list({}).expect(200);
      expect(names(res)).toEqual(["ZZ Delta 100% Wiper", "ZZ Gamma Tyre", "ZZ beta Oil", "ZZ Alpha Pad"]);
    });

    it("sort=price_asc / price_desc / name (case-insensitive)", async () => {
      expect(names(await list({ sort: "price_asc" }))).toEqual(["ZZ Delta 100% Wiper", "ZZ Alpha Pad", "ZZ beta Oil", "ZZ Gamma Tyre"]);
      expect(names(await list({ sort: "price_desc" }))).toEqual(["ZZ Gamma Tyre", "ZZ beta Oil", "ZZ Alpha Pad", "ZZ Delta 100% Wiper"]);
      expect(names(await list({ sort: "name" }))).toEqual(["ZZ Alpha Pad", "ZZ beta Oil", "ZZ Delta 100% Wiper", "ZZ Gamma Tyre"]);
    });

    it("category filter", async () => {
      expect(names(await list({ category: "oil-fluids" }))).toEqual(["ZZ beta Oil"]);
    });

    it("brand filter is exact and case-insensitive", async () => {
      expect(names(await list({ brand: "BOSCH", sort: "name" }))).toEqual(["ZZ Alpha Pad", "ZZ Delta 100% Wiper"]);
      expect(names(await list({ brand: "Bos" }))).toEqual([]);
    });

    it("sale=true returns only discounted products", async () => {
      expect(names(await list({ sale: "true" }))).toEqual(["ZZ beta Oil"]);
      expect(names(await list({ sale: "false" }))).toHaveLength(4);
    });

    it("q searches name, brand and description case-insensitively", async () => {
      expect(names(await h.http().get("/api/products").query({ q: "MICHELIN" }))).toContain("ZZ Gamma Tyre");
      expect(names(await h.http().get("/api/products").query({ q: "sedans" }))).toEqual(["ZZ Delta 100% Wiper"]);
    });

    it("q treats % and _ literally", async () => {
      expect(names(await h.http().get("/api/products").query({ q: "100%" }))).toEqual(["ZZ Delta 100% Wiper"]);
      expect(names(await h.http().get("/api/products").query({ q: "ZZ _lpha" }))).toEqual([]);
    });

    it("filters combine", async () => {
      expect(names(await list({ brand: "bosch", category: "accessories" }))).toEqual(["ZZ Delta 100% Wiper"]);
      expect(names(await list({ brand: "bosch", category: "oil-fluids" }))).toEqual([]);
    });

    it("SQL injection attempts are inert", async () => {
      const res = await h.http().get("/api/products").query({ q: "'; drop table products; --" }).expect(200);
      expect(res.body).toEqual([]);
      await h.http().get("/api/products").expect(200);
    });

    it.each([
      { sort: "random" },
      { category: "nope" },
      { sale: "maybe" },
      { unknown: "1" },
    ])("invalid query %o -> 400", async (query) => {
      await h.http().get("/api/products").query(query).expect(400);
    });
  });

  describe("legacy documents written by the old Vue app", () => {
    const legacyId = "LegacyProduct00000001";
    const legacyCreated = new Date("2025-05-01T08:00:00Z");

    beforeAll(async () => {
      await h.put("products", legacyId, {
        name: "Legacy Brake Disc",
        brand: "OldBrand",
        price: 1500,
        originalPrice: 1800,
        image: "/image/product_3.png",
        description: "Sold since 2025",
        isSale: true,
        createdAt: Timestamp.fromDate(legacyCreated),
        // no category, no stock, no updatedAt, no imageUrl
      });
      await h.put("products", "LegacyDataImage000001", {
        name: "Legacy Base64 Part",
        brand: "OldBrand",
        price: 99,
        image: "data:image/png;base64,iVBORw0KGgo=",
        createdAt: Timestamp.fromDate(legacyCreated),
      });
    });

    it("maps image -> imageUrl and applies safe defaults (category parts, stock 0, updatedAt = createdAt)", async () => {
      const res = await h.http().get(`/api/products/${legacyId}`).expect(200);
      expect(res.body).toEqual({
        id: legacyId,
        name: "Legacy Brake Disc",
        brand: "OldBrand",
        category: "parts",
        price: 1500,
        originalPrice: 1800,
        imageUrl: "/image/product_3.png",
        description: "Sold since 2025",
        isSale: true,
        stock: 0,
        createdAt: "2025-05-01T08:00:00.000Z",
        updatedAt: "2025-05-01T08:00:00.000Z",
      });
    });

    it("links base64 data: images instead of embedding them", async () => {
      const res = await h.http().get("/api/products/LegacyDataImage000001").expect(200);
      expect(res.body.imageUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/api\/products\/LegacyDataImage000001\/image\?v=[0-9a-f]{12}$/);
      expect(res.body.originalPrice).toBeNull();
      expect(res.body.isSale).toBe(false);
      const listed = (await h.http().get("/api/products").query({ q: "legacy base64" }).expect(200)).body as Product[];
      // Each h.http() call is a new server on a new port, so compare the path, not the origin.
      expect(new URL(listed[0]!.imageUrl).pathname + new URL(listed[0]!.imageUrl).search).toBe(new URL(res.body.imageUrl).pathname + new URL(res.body.imageUrl).search);
    });

    it("serves the stored image bytes, cached for a year at the current version", async () => {
      const { imageUrl } = (await h.http().get("/api/products/LegacyDataImage000001").expect(200)).body as Product;
      const path = new URL(imageUrl).pathname + new URL(imageUrl).search;
      const res = await h.http().get(path).buffer(true).expect(200);
      expect(res.headers["content-type"]).toBe("image/png");
      expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(Buffer.from(res.body as Buffer).equals(Buffer.from("iVBORw0KGgo=", "base64"))).toBe(true);
    });

    it("a stale or missing version is served but only cached briefly", async () => {
      const res = await h.http().get("/api/products/LegacyDataImage000001/image?v=000000000000").expect(200);
      expect(res.headers["cache-control"]).toBe("public, max-age=300");
      await h.http().get("/api/products/LegacyDataImage000001/image").expect(200);
    });

    it("404 when there is no stored image to serve: a path image, an SVG, or a missing product", async () => {
      await h.http().get(`/api/products/${legacyId}/image`).expect(404);
      await h.put("products", "LegacySvgImage0000001", { name: "Svg", brand: "SvgOnly", price: 1, image: "data:image/svg+xml;base64,PHN2Zy8+" });
      await h.http().get("/api/products/LegacySvgImage0000001/image").expect(404);
      const svg = (await h.http().get("/api/products/LegacySvgImage0000001").expect(200)).body as Product;
      expect(svg.imageUrl.startsWith("data:")).toBe(true); // not servable, so not swapped for a dead link
      await h.http().get(`/api/products/${MISSING}/image`).expect(404);
    });

    it("an admin edit that sends the served URL back keeps the stored image", async () => {
      const before = (await h.http().get("/api/products/LegacyDataImage000001").expect(200)).body as Product;
      await h
        .http()
        .put("/api/products/LegacyDataImage000001")
        .set("Authorization", adminAuth)
        .send({ name: "Legacy Base64 Part", brand: "OldBrand", category: "parts", price: 99, imageUrl: before.imageUrl })
        .expect(200);
      const after = (await h.http().get("/api/products/LegacyDataImage000001").expect(200)).body as Product;
      expect(new URL(after.imageUrl).search).toBe(new URL(before.imageUrl).search); // same version: same stored image
      await h.http().get("/api/products/LegacyDataImage000001/image").expect(200);
    });

    it("legacy docs take part in list, filters and brands using their mapped values", async () => {
      const all = (await h.http().get("/api/products").query({ brand: "oldbrand", sort: "price_asc" }).expect(200)).body as Product[];
      expect(all.map((p) => p.name)).toEqual(["Legacy Base64 Part", "Legacy Brake Disc"]);
      const parts = (await h.http().get("/api/products").query({ category: "parts", q: "legacy" }).expect(200)).body as Product[];
      expect(parts).toHaveLength(2);
      const sale = (await h.http().get("/api/products").query({ sale: "true", q: "legacy" }).expect(200)).body as Product[];
      expect(sale.map((p) => p.name)).toEqual(["Legacy Brake Disc"]);
      expect((await h.http().get("/api/products/brands").expect(200)).body).toContain("OldBrand");
    });

    it("new writes still refuse data: images, and write both imageUrl and the legacy `image` field", async () => {
      await h.http().post("/api/products").set("Authorization", adminAuth).send(input({ imageUrl: "data:image/png;base64,AAAA" })).expect(400);
      const p = await create({ imageUrl: "/image/product_2.png" });
      expect(await h.get("products", p.id)).toMatchObject({ imageUrl: "/image/product_2.png", image: "/image/product_2.png", stock: 10 });
    });

    it("PUT on a legacy doc keeps it readable, does not invent stock, and adds imageUrl", async () => {
      const { stock: _s, ...body } = input({ name: "Legacy Renamed", imageUrl: "/image/product_4.png" });
      const res = await h.http().put(`/api/products/${legacyId}`).set("Authorization", adminAuth).send(body).expect(200);
      expect(res.body).toMatchObject({ name: "Legacy Renamed", stock: 0, imageUrl: "/image/product_4.png", createdAt: "2025-05-01T08:00:00.000Z" });
      expect(await h.get("products", legacyId)).not.toHaveProperty("stock");
    });

    it("stock adjust on a legacy doc without stock starts from 0", async () => {
      const id = randomId();
      await h.put("products", id, { name: "No Stock Field", brand: "OldBrand", price: 10, createdAt: Timestamp.fromDate(legacyCreated) });
      await h.http().patch(`/api/products/${id}/stock`).set("Authorization", adminAuth).send({ delta: -1 }).expect(409);
      const res = await h.http().patch(`/api/products/${id}/stock`).set("Authorization", adminAuth).send({ delta: 4 }).expect(200);
      expect(res.body.stock).toBe(4);
    });
  });

  it("GET /products/brands returns distinct, sorted brands", async () => {
    const res = await h.http().get("/api/products/brands").expect(200);
    const brands = res.body as string[];
    expect(brands).toEqual([...new Set(brands)]);
    expect(brands).toEqual([...brands].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    expect(brands).toEqual(expect.arrayContaining(["Bosch", "Castrol", "Michelin"]));
  });
});
