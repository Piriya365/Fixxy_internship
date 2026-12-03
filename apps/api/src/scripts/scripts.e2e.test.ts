import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { deleteApp, type App } from "firebase-admin/app";
import { PRODUCT_CATEGORIES } from "@fixxy/shared";
import { clearFirestore, openEmulatorFirestore, TEST_PROJECT_ID } from "../testutil/app.js";
import { backfillPatch, backfillProducts } from "./backfill-products.js";
import { SEED_PRODUCTS, seedProducts } from "./seed-data.js";

const webPublic = fileURLToPath(new URL("../../../web/public", import.meta.url));
const apiDir = fileURLToPath(new URL("../..", import.meta.url));
const tsx = `${apiDir}/node_modules/.bin/tsx`;

describe("operator scripts (Firestore emulator)", () => {
  let app: App;
  let db: Firestore;
  beforeAll(async () => {
    ({ app, db } = await openEmulatorFirestore("scripts-test"));
  });
  afterAll(async () => {
    await deleteApp(app);
  });
  beforeEach(async () => {
    await clearFirestore();
  });

  const count = async (col: string): Promise<number> => (await db.collection(col).get()).size;
  const legacyProduct = (over: Record<string, unknown> = {}) => ({
    name: "Legacy",
    brand: "OldBrand",
    price: 100,
    image: "/image/product_3.png",
    description: "",
    isSale: false,
    createdAt: Timestamp.fromDate(new Date("2025-01-01T00:00:00Z")),
    ...over,
  });

  describe("seed", () => {
    it("is a dry run by default: reports the plan and writes nothing", async () => {
      const result = await seedProducts(db, { apply: false });
      expect(result).toMatchObject({ applied: false, existing: [] });
      expect(result.toInsert).toHaveLength(SEED_PRODUCTS.length);
      expect(await count("products")).toBe(0);
    });

    it("--apply writes the catalogue; running again inserts nothing and never touches existing docs", async () => {
      const first = await seedProducts(db, { apply: true, now: new Date("2026-12-02T03:30:00Z") });
      expect(first.toInsert).toHaveLength(SEED_PRODUCTS.length);
      expect(await count("products")).toBe(SEED_PRODUCTS.length);
      const second = await seedProducts(db, { apply: true });
      expect(second.toInsert).toEqual([]);
      expect(second.existing).toHaveLength(SEED_PRODUCTS.length);
      expect(await count("products")).toBe(SEED_PRODUCTS.length);
    });

    it("skips seed products that already exist (matched by name + brand), including legacy-shaped ones", async () => {
      await db.collection("products").doc("Legacy000000000000001").set(legacyProduct({ name: "Rear Brake Pad Set", brand: "Bosch" }));
      const result = await seedProducts(db, { apply: true });
      expect(result.existing).toEqual(["Rear Brake Pad Set"]);
      expect(await count("products")).toBe(SEED_PRODUCTS.length);
    });

    it("is a realistic mix: 4+ categories, 2+ on sale, exactly one low-stock", () => {
      expect(new Set(SEED_PRODUCTS.map((p) => p.category)).size).toBeGreaterThanOrEqual(4);
      for (const p of SEED_PRODUCTS) expect(PRODUCT_CATEGORIES).toContain(p.category);
      const sale = SEED_PRODUCTS.filter((p) => p.isSale);
      expect(sale.length).toBeGreaterThanOrEqual(2);
      for (const p of sale) expect(p.originalPrice ?? 0).toBeGreaterThan(p.price);
      expect(SEED_PRODUCTS.filter((p) => p.stock <= 5)).toHaveLength(1);
      expect(SEED_PRODUCTS.length).toBeGreaterThanOrEqual(10);
    });

    it("every image path points at a real file in apps/web/public", () => {
      for (const p of SEED_PRODUCTS) {
        expect(p.imageUrl.startsWith("/image/")).toBe(true);
        expect(existsSync(`${webPublic}${p.imageUrl}`), p.imageUrl).toBe(true);
      }
    });

    it("the CLI is a dry run without --apply and writes with it (against the emulator only)", () => {
      const env = { ...process.env, FIREBASE_PROJECT_ID: TEST_PROJECT_ID };
      const dry = execFileSync(tsx, ["src/scripts/seed.ts"], { cwd: apiDir, env, encoding: "utf8" });
      expect(dry).toContain("mode=DRY-RUN");
      expect(dry).toContain("target=EMULATOR");
      expect(dry).toContain("would insert: Rear Brake Pad Set");
      const applied = execFileSync(tsx, ["src/scripts/seed.ts", "--apply"], { cwd: apiDir, env, encoding: "utf8" });
      expect(applied).toContain("mode=APPLY");
      expect(applied).toContain(`Done: ${SEED_PRODUCTS.length} inserted`);
    });
  });

  describe("backfill", () => {
    it("backfillPatch only adds what is missing and never overwrites valid values", () => {
      expect(backfillPatch(legacyProduct(), 7)).toEqual({ category: "parts", stock: 7, imageUrl: "/image/product_3.png" });
      expect(backfillPatch(legacyProduct({ category: "oil-fluids", stock: 0, imageUrl: "/x.png" }), 7)).toEqual({});
      expect(backfillPatch(legacyProduct({ category: "bogus", stock: "5" }), 7)).toEqual({ category: "parts", stock: 7, imageUrl: "/image/product_3.png" });
      expect(backfillPatch({ name: "No image at all" }, 0)).toEqual({ category: "parts", stock: 0, imageUrl: "/image/no_image.png" });
    });

    it("never copies a base64 image into imageUrl (document size limit)", () => {
      const patch = backfillPatch(legacyProduct({ image: "data:image/png;base64,AAAA" }), 1);
      expect(patch).not.toHaveProperty("imageUrl");
    });

    it("is a dry run by default: lists the changes and writes nothing", async () => {
      await db.collection("products").doc("LegacyA0000000000001").set(legacyProduct());
      const result = await backfillProducts(db, { apply: false, stock: 5 });
      expect(result).toMatchObject({ total: 1, applied: false });
      expect(result.changes).toEqual([{ id: "LegacyA0000000000001", name: "Legacy", patch: { category: "parts", stock: 5, imageUrl: "/image/product_3.png" } }]);
      expect((await db.collection("products").doc("LegacyA0000000000001").get()).data()).not.toHaveProperty("stock");
    });

    it("--apply (with --stock) fills the gaps, leaves complete products alone, and is idempotent", async () => {
      await db.collection("products").doc("LegacyA0000000000001").set(legacyProduct());
      await db.collection("products").doc("ModernB0000000000001").set(legacyProduct({ name: "Modern", category: "electrical", stock: 3, imageUrl: "/x.png" }));
      const result = await backfillProducts(db, { apply: true, stock: 12 });
      expect(result.changes.map((c) => c.id)).toEqual(["LegacyA0000000000001"]);
      expect((await db.collection("products").doc("LegacyA0000000000001").get()).data()).toMatchObject({ category: "parts", stock: 12, imageUrl: "/image/product_3.png", image: "/image/product_3.png", name: "Legacy" });
      expect((await db.collection("products").doc("ModernB0000000000001").get()).data()).toMatchObject({ category: "electrical", stock: 3, imageUrl: "/x.png" });
      const again = await backfillProducts(db, { apply: true, stock: 99 });
      expect(again.changes).toEqual([]);
      expect((await db.collection("products").doc("LegacyA0000000000001").get()).data()?.["stock"]).toBe(12);
    });

    it("rejects an invalid --stock", async () => {
      await expect(backfillProducts(db, { apply: false, stock: -1 })).rejects.toThrow(/--stock/);
      await expect(backfillProducts(db, { apply: false, stock: 1.5 })).rejects.toThrow(/--stock/);
      await expect(backfillProducts(db, { apply: false, stock: Number.NaN })).rejects.toThrow(/--stock/);
    });

    it("the CLI dry-runs by default, with the --stock option echoed", async () => {
      await db.collection("products").doc("LegacyA0000000000001").set(legacyProduct());
      const env = { ...process.env, FIREBASE_PROJECT_ID: TEST_PROJECT_ID };
      const out = execFileSync(tsx, ["src/scripts/backfill.ts", "--stock=4"], { cwd: apiDir, env, encoding: "utf8" });
      expect(out).toContain("mode=DRY-RUN");
      expect(out).toContain("stock for products without one: 4");
      expect(out).toContain("would update LegacyA0000000000001");
      expect((await db.collection("products").doc("LegacyA0000000000001").get()).data()).not.toHaveProperty("stock");
      execFileSync(tsx, ["src/scripts/backfill.ts", "--stock=4", "--apply"], { cwd: apiDir, env, encoding: "utf8" });
      expect((await db.collection("products").doc("LegacyA0000000000001").get()).data()?.["stock"]).toBe(4);
    });
  });
});
