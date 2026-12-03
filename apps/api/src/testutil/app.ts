// Test-only helpers (excluded from the tsc build). Builds the REAL AppModule + global setup on top of:
//  - the Firestore emulator (run via `firebase emulators:exec`, see package.json "test"), cleared for every harness,
//  - a fake ID token verifier (tests mint tokens locally); `realVerifier: true` uses firebase-admin against the Auth emulator,
//  - a controllable clock.
import { randomBytes } from "node:crypto";
import { UnauthorizedException } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type DocumentData, type Firestore } from "firebase-admin/firestore";
import request from "supertest";
import { AppModule } from "../app.module.js";
import { configureApp } from "../app.setup.js";
import { ID_TOKEN_VERIFIER, type IdTokenVerifier, type VerifiedToken } from "../auth/token-verifier.js";
import { CLOCK, type Clock } from "../common/clock.js";
import { FIRESTORE } from "../firebase/firestore.js";

/** Wednesday 2026-12-02 10:30 in Asia/Bangkok. */
export const DEFAULT_NOW = new Date("2026-12-02T03:30:00Z");
export const TEST_PROJECT_ID = process.env["GCLOUD_PROJECT"] ?? "demo-fixxy";

export class MutableClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  set(date: Date): void {
    this.current = date;
  }
}

/** Random Firestore-style id (mixed case on purpose: real ids are case-sensitive). */
export function randomId(length = 20): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

interface FakeClaims {
  uid: string;
  email: string;
  name: string;
  exp: number; // epoch seconds
}

class FakeIdTokenVerifier implements IdTokenVerifier {
  async verify(idToken: string): Promise<VerifiedToken> {
    const [prefix, payload] = idToken.split(".");
    if (prefix !== "faketoken" || !payload) throw new UnauthorizedException("Invalid or expired token");
    let claims: FakeClaims;
    try {
      claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as FakeClaims;
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (typeof claims.uid !== "string" || claims.exp * 1000 < Date.now()) throw new UnauthorizedException("Invalid or expired token");
    return { uid: claims.uid, email: claims.email, name: claims.name };
  }
}

export interface TokenOptions {
  sub?: string;
  email?: string;
  name?: string;
  /** seconds from now (negative = already expired); default 3600 */
  expiresIn?: number;
}

export interface TestUser {
  id: string;
  email: string;
  /** `Authorization` header value */
  bearer: () => Promise<string>;
}

export interface Harness {
  app: NestExpressApplication;
  db: Firestore;
  clock: MutableClock;
  /** supertest agent bound to the app */
  http: () => ReturnType<typeof request>;
  signToken: (options?: TokenOptions) => Promise<string>;
  /** A signed-in user. users/{uid} is created by the API on first request, like in production. */
  user: (email?: string) => TestUser;
  /** A user whose users/{uid} doc is pre-created with role "admin" (production: set in the Firebase console). */
  admin: (email?: string) => Promise<TestUser>;
  /** Raw Firestore access for assertions and arranging legacy documents. */
  get: (collection: string, id: string) => Promise<DocumentData | undefined>;
  all: (collection: string) => Promise<(DocumentData & { _id: string })[]>;
  put: (collection: string, id: string, data: DocumentData) => Promise<void>;
  close: () => Promise<void>;
}

export interface HarnessOptions {
  now?: Date;
  throttleLimit?: number;
  allowedOrigins?: string;
  /** use firebase-admin's real verifyIdToken against the Auth emulator instead of the fake verifier */
  realVerifier?: boolean;
}

export async function clearFirestore(projectId = TEST_PROJECT_ID): Promise<void> {
  const host = process.env["FIRESTORE_EMULATOR_HOST"];
  if (!host) throw new Error("FIRESTORE_EMULATOR_HOST is not set: run the tests through `pnpm test` (firebase emulators:exec)");
  const res = await fetch(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Could not clear the Firestore emulator: ${res.status}`);
}

/** A firebase-admin app + Firestore pointed at the emulator (refuses to run against anything else). */
export async function openEmulatorFirestore(name: string): Promise<{ app: App; db: Firestore }> {
  if (!process.env["FIRESTORE_EMULATOR_HOST"]) throw new Error("FIRESTORE_EMULATOR_HOST is not set: refusing to touch a real project");
  const app = initializeApp({ projectId: TEST_PROJECT_ID }, name);
  return { app, db: getFirestore(app) };
}

let harnessCounter = 0;

export async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  const ENV_KEYS = ["THROTTLE_LIMIT", "ALLOWED_ORIGINS", "TRUST_PROXY"] as const;
  const previousEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  process.env["THROTTLE_LIMIT"] = String(options.throttleLimit ?? 100_000);
  process.env["ALLOWED_ORIGINS"] = options.allowedOrigins ?? "http://localhost:3200";
  delete process.env["TRUST_PROXY"];

  await clearFirestore();
  const { app: fbApp, db } = await openEmulatorFirestore(`harness-${++harnessCounter}`);
  const clock = new MutableClock(options.now ?? DEFAULT_NOW);

  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(FIRESTORE)
    .useValue(db)
    .overrideProvider(CLOCK)
    .useValue(clock);
  if (!options.realVerifier) builder.overrideProvider(ID_TOKEN_VERIFIER).useValue(new FakeIdTokenVerifier());
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  const signToken = async (o: TokenOptions = {}): Promise<string> => {
    const claims: FakeClaims = {
      uid: o.sub ?? randomId(28),
      email: o.email ?? "user@example.com",
      name: o.name ?? "",
      exp: Math.floor(Date.now() / 1000) + (o.expiresIn ?? 3600),
    };
    return `faketoken.${Buffer.from(JSON.stringify(claims)).toString("base64url")}`;
  };

  const user = (email = `user-${randomId(8).toLowerCase()}@example.com`): TestUser => {
    const id = randomId(28);
    return { id, email, bearer: async () => `Bearer ${await signToken({ sub: id, email })}` };
  };

  return {
    app,
    db,
    clock,
    http: () => request(app.getHttpServer()),
    signToken,
    user,
    async admin(email = `admin-${randomId(8).toLowerCase()}@example.com`) {
      const u = user(email);
      await db.collection("users").doc(u.id).set({ email, name: "Admin", phone: "", role: "admin", createdAt: DEFAULT_NOW.toISOString() });
      return u;
    },
    async get(collection, id) {
      const snap = await db.collection(collection).doc(id).get();
      return snap.exists ? snap.data() : undefined;
    },
    async all(collection) {
      const snap = await db.collection(collection).get();
      return snap.docs.map((d) => ({ ...d.data(), _id: d.id }));
    },
    async put(collection, id, data) {
      await db.collection(collection).doc(id).set(data);
    },
    async close() {
      await app.close();
      await deleteApp(fbApp);
      for (const k of ENV_KEYS) {
        const prev = previousEnv[k];
        if (prev === undefined) delete process.env[k];
        else process.env[k] = prev;
      }
    },
  };
}
