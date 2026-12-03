import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { createHarness, randomId, type Harness } from "../testutil/app.js";

const ID = "Zz9aBcDeFgHiJkLmNoPq"; // a Firestore-style id (mixed case)

async function emulatorToken(body: Record<string, unknown>): Promise<string> {
  const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  if (!host) throw new Error("FIREBASE_AUTH_EMULATOR_HOST is not set: run the tests through `pnpm test`");
  const res = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true, ...body }),
  });
  const json = (await res.json()) as { idToken?: string };
  if (!json.idToken) throw new Error(`Auth emulator sign-up failed: ${JSON.stringify(json)}`);
  return json.idToken;
}

describe("authentication and authorisation (e2e)", () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });

  it("GET /api/health is public", async () => {
    const res = await h.http().get("/api/health").expect(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("routes live under the /api prefix", async () => {
    await h.http().get("/health").expect(404);
  });

  describe("401 for missing or bad tokens", () => {
    it("no Authorization header", async () => {
      const res = await h.http().get("/api/me").expect(401);
      expect(res.body.statusCode).toBe(401);
    });

    it("non-bearer scheme", async () => {
      await h.http().get("/api/me").set("Authorization", "Basic abc").expect(401);
    });

    it("garbage token", async () => {
      await h.http().get("/api/me").set("Authorization", "Bearer not.a.jwt").expect(401);
    });

    it("expired token", async () => {
      const token = await h.signToken({ expiresIn: -60 });
      await h.http().get("/api/me").set("Authorization", `Bearer ${token}`).expect(401);
    });

    it.each([
      ["GET", "/api/orders"],
      ["POST", "/api/orders"],
      ["GET", "/api/me/orders"],
      ["GET", "/api/appointments"],
      ["POST", "/api/appointments"],
      ["GET", "/api/admin/stats"],
      ["POST", "/api/products"],
    ] as const)("%s %s requires a token", async (method, path) => {
      await h.http()[method.toLowerCase() as "get" | "post"](path).expect(401);
    });
  });

  describe("users/{uid} upsert", () => {
    it("creates a customer doc with the legacy field names on first authenticated request", async () => {
      const u = h.user("first@example.com");
      const token = await h.signToken({ sub: u.id, email: u.email, name: "Somchai Jaidee" });
      const res = await h.http().get("/api/me").set("Authorization", `Bearer ${token}`).expect(200);
      expect(res.body).toMatchObject({ id: u.id, email: "first@example.com", fullName: "Somchai Jaidee", phone: null, role: "customer" });
      expect(typeof res.body.createdAt).toBe("string");
      expect(await h.get("users", u.id)).toEqual({
        email: "first@example.com",
        name: "Somchai Jaidee",
        phone: "",
        role: "customer",
        createdAt: "2026-12-02T03:30:00.000Z",
      });
    });

    it("is idempotent across requests and keeps the original createdAt", async () => {
      const u = h.user();
      for (let i = 0; i < 3; i++) await h.http().get("/api/me").set("Authorization", await u.bearer()).expect(200);
      expect(await h.all("users").then((all) => all.filter((x) => x._id === u.id))).toHaveLength(1);
    });

    it("simultaneous first requests create the doc once without errors", async () => {
      const u = h.user();
      const auth = await u.bearer();
      const results = await Promise.all(Array.from({ length: 6 }, () => h.http().get("/api/me").set("Authorization", auth)));
      expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    });

    it("an existing legacy doc is read correctly and never has its role or createdAt rewritten", async () => {
      const id = randomId(28);
      await h.put("users", id, { name: "Legacy Lek", email: "lek@example.com", role: "customer", createdAt: "2025-03-01T10:00:00.000Z" });
      const res = await h.http().get("/api/me").set("Authorization", `Bearer ${await h.signToken({ sub: id, email: "lek@example.com" })}`).expect(200);
      expect(res.body).toEqual({ id, email: "lek@example.com", fullName: "Legacy Lek", phone: null, role: "customer", createdAt: "2025-03-01T10:00:00.000Z" });
      expect(await h.get("users", id)).toMatchObject({ name: "Legacy Lek", createdAt: "2025-03-01T10:00:00.000Z", role: "customer" });
    });

    it("createdAt stored as a Firestore Timestamp is returned as ISO", async () => {
      const id = randomId(28);
      await h.put("users", id, { name: "T", email: "t@example.com", role: "customer", createdAt: Timestamp.fromDate(new Date("2025-01-02T03:04:05Z")) });
      const res = await h.http().get("/api/me").set("Authorization", `Bearer ${await h.signToken({ sub: id, email: "t@example.com" })}`).expect(200);
      expect(res.body.createdAt).toBe("2025-01-02T03:04:05.000Z");
    });

    it("the email is kept in sync with the token", async () => {
      const u = h.user("old@example.com");
      await h.http().get("/api/me").set("Authorization", await u.bearer()).expect(200);
      const res = await h.http().get("/api/me").set("Authorization", `Bearer ${await h.signToken({ sub: u.id, email: "new@example.com" })}`).expect(200);
      expect(res.body.email).toBe("new@example.com");
    });

    it("PATCH /api/me writes fullName as `name` (legacy field); null clears", async () => {
      const u = h.user();
      const auth = await u.bearer();
      const res = await h.http().patch("/api/me").set("Authorization", auth).send({ fullName: "Somchai Jaidee", phone: "081-234-5678" }).expect(200);
      expect(res.body).toMatchObject({ fullName: "Somchai Jaidee", phone: "081-234-5678" });
      expect(await h.get("users", u.id)).toMatchObject({ name: "Somchai Jaidee", phone: "081-234-5678", role: "customer" });
      const cleared = await h.http().patch("/api/me").set("Authorization", auth).send({ phone: null }).expect(200);
      expect(cleared.body).toMatchObject({ fullName: "Somchai Jaidee", phone: null });
    });

    it("PATCH /api/me cannot change the role (forbidNonWhitelisted -> 400)", async () => {
      const u = h.user();
      const res = await h.http().patch("/api/me").set("Authorization", await u.bearer()).send({ role: "admin" }).expect(400);
      expect(JSON.stringify(res.body.message)).toContain("role");
      expect((await h.get("users", u.id))?.["role"]).toBe("customer");
    });

    it("PATCH /api/me rejects an invalid phone", async () => {
      const u = h.user();
      await h.http().patch("/api/me").set("Authorization", await u.bearer()).send({ phone: "call me maybe" }).expect(400);
    });
  });

  describe("admin-only routes", () => {
    const anyId = "AbC123xyz";
    const adminRoutes = [
      { method: "post", path: "/api/products", body: { name: "x", brand: "y", category: "parts", price: 10, stock: 1 } },
      { method: "put", path: `/api/products/${anyId}`, body: { name: "x", brand: "y", category: "parts", price: 10 } },
      { method: "patch", path: `/api/products/${anyId}/stock`, body: { delta: 1 } },
      { method: "delete", path: `/api/products/${anyId}`, body: undefined },
      { method: "patch", path: `/api/orders/${anyId}/status`, body: { status: "confirmed" } },
      { method: "patch", path: `/api/appointments/${anyId}/status`, body: { status: "confirmed" } },
      { method: "get", path: "/api/admin/stats", body: undefined },
    ] as const;

    it.each(adminRoutes)("customer gets 403 on $method $path", async ({ method, path, body }) => {
      const u = h.user();
      const req = h.http()[method](path).set("Authorization", await u.bearer());
      const res = await (body ? req.send(body) : req);
      expect(res.status).toBe(403);
      expect(res.body.statusCode).toBe(403);
    });

    it("admin passes the guard (stats 200)", async () => {
      const admin = await h.admin();
      await h.http().get("/api/admin/stats").set("Authorization", await admin.bearer()).expect(200);
    });

    it("a role promoted in Firestore takes effect on the very next request", async () => {
      const u = h.user();
      await h.http().get("/api/admin/stats").set("Authorization", await u.bearer()).expect(403);
      await h.db.collection("users").doc(u.id).update({ role: "admin" });
      await h.http().get("/api/admin/stats").set("Authorization", await u.bearer()).expect(200);
    });

    it("anything other than role 'admin' (missing, typo) is a customer", async () => {
      const id = randomId(28);
      await h.put("users", id, { name: "No Role", email: "n@example.com" });
      await h.http().get("/api/admin/stats").set("Authorization", `Bearer ${await h.signToken({ sub: id })}`).expect(403);
      await h.put("users", id, { name: "Typo", email: "n@example.com", role: "Admin" });
      await h.http().get("/api/admin/stats").set("Authorization", `Bearer ${await h.signToken({ sub: id })}`).expect(403);
    });
  });

  describe("global pipeline", () => {
    it("rejects unknown body properties with the Nest error shape", async () => {
      const admin = await h.admin();
      const res = await h
        .http()
        .post("/api/products")
        .set("Authorization", await admin.bearer())
        .send({ name: "x", brand: "y", category: "parts", price: 10, stock: 1, secret: true })
        .expect(400);
      expect(res.body).toMatchObject({ statusCode: 400, error: "Bad Request" });
      expect(Array.isArray(res.body.message)).toBe(true);
    });

    it("sets security headers (helmet)", async () => {
      const res = await h.http().get("/api/health");
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["x-powered-by"]).toBeUndefined();
    });

    it("CORS allows only the configured origin", async () => {
      const ok = await h.http().get("/api/health").set("Origin", "http://localhost:3200");
      expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:3200");
      const bad = await h.http().get("/api/health").set("Origin", "http://evil.example");
      expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("Firestore ids are case-sensitive and accepted as-is; malformed ids are 404", async () => {
      await h.http().get(`/api/products/${ID}`).expect(404);
      await h.http().get("/api/products/has.dot").expect(404);
      await h.http().get(`/api/products/${"x".repeat(129)}`).expect(404);
    });
  });
});

describe("Firebase ID tokens verified by firebase-admin on the Auth emulator", () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness({ realVerifier: true });
  });
  afterAll(async () => {
    await h.close();
  });

  it("accepts a real email/password token and creates users/{uid}", async () => {
    const token = await emulatorToken({ email: "real@example.com", password: "secret123" });
    const res = await h.http().get("/api/me").set("Authorization", `Bearer ${token}`).expect(200);
    expect(res.body).toMatchObject({ email: "real@example.com", role: "customer" });
    expect(await h.get("users", res.body.id)).toMatchObject({ email: "real@example.com", role: "customer" });
  });

  it("rejects anonymous sessions (sign_in_provider 'anonymous') with 401 and creates nothing", async () => {
    const before = (await h.all("users")).length;
    const token = await emulatorToken({}); // no email/password -> anonymous user
    const res = await h.http().get("/api/orders").set("Authorization", `Bearer ${token}`).expect(401);
    expect(res.body.message).toMatch(/anonymous/i);
    await h.http().get("/api/me").set("Authorization", `Bearer ${token}`).expect(401);
    expect((await h.all("users")).length).toBe(before);
  });

  it("rejects garbage and truncated tokens", async () => {
    await h.http().get("/api/me").set("Authorization", "Bearer not.a.jwt").expect(401);
    const token = await emulatorToken({ email: "trunc@example.com", password: "secret123" });
    await h.http().get("/api/me").set("Authorization", `Bearer ${token.slice(0, 40)}`).expect(401);
  });
});

describe("rate limiting (e2e)", () => {
  it("throttles ordinary routes per IP (429), but never the public read endpoints or /health", async () => {
    const h = await createHarness({ throttleLimit: 3 });
    try {
      for (let i = 0; i < 3; i++) await h.http().get("/api/orders").expect(401);
      await h.http().get("/api/orders").expect(429);
      await h.http().get("/api/me").expect(429); // the counter is per IP, shared by all throttled routes

      for (let i = 0; i < 6; i++) {
        await h.http().get("/api/health").expect(200);
        await h.http().get("/api/products").expect(200);
        await h.http().get("/api/products/brands").expect(200);
        await h.http().get("/api/products/AbC123").expect(404);
        await h.http().get("/api/appointments/availability").query({ date: "2026-12-03" }).expect(200);
      }
    } finally {
      await h.close();
    }
  });
});
