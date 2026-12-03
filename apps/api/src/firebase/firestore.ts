import { Timestamp, type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";

export type { DocumentData, Firestore, Transaction };

/** Injection token for the Firestore instance. */
export const FIRESTORE = Symbol("FIRESTORE");

/** Collection names. The first four are shared with the legacy Vue app and must keep their names. */
export const COL = {
  users: "users",
  products: "products",
  orders: "orders",
  appointments: "appointments",
  /** Per-slot mutex docs `{date}_{HHMM}` that serialise bookings for one slot. */
  appointmentSlots: "appointmentSlots",
  /** Per-user mutex docs `{uid}_orders` / `{uid}_appointments` that serialise the per-user caps. */
  userLocks: "userLocks",
  /** Reserved human codes (FX-/BK-) so codes stay unique; Firestore has no unique constraints. */
  codes: "codes",
} as const;

/** A document read from Firestore: id plus raw (possibly legacy-shaped) data. */
export interface RawDoc {
  id: string;
  data: DocumentData;
}

/** Firestore auto-ids are 20 chars of [A-Za-z0-9]; allow a bit more (legacy/imported ids), still path-safe. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
export const isValidId = (value: unknown): value is string => typeof value === "string" && ID_PATTERN.test(value);

/** Transactions retry on contention; the default of 5 attempts is too few for bursts on one hot slot. */
const MAX_TX_ATTEMPTS = 40;

export function runTx<T>(db: Firestore, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.runTransaction(fn, { maxAttempts: MAX_TX_ATTEMPTS });
}

/** gRPC status codes surfaced as `err.code` by the Firestore client. */
export const GRPC_NOT_FOUND = 5;
export const GRPC_ALREADY_EXISTS = 6;

export const errorCode = (err: unknown): unknown =>
  typeof err === "object" && err !== null && "code" in err ? (err as { code: unknown }).code : undefined;

export const toTimestamp = (date: Date): Timestamp => Timestamp.fromDate(date);

const EPOCH_ISO = "1970-01-01T00:00:00.000Z";
export { EPOCH_ISO };

/** Firestore Timestamp | Date | ISO string | epoch ms | {seconds} -> ISO string, or null when unreadable. */
export function toIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value).toISOString();
  if (typeof value === "object" && value !== null) {
    const v = value as { seconds?: unknown; _seconds?: unknown; nanoseconds?: unknown; _nanoseconds?: unknown };
    const seconds = typeof v.seconds === "number" ? v.seconds : typeof v._seconds === "number" ? v._seconds : null;
    if (seconds !== null) {
      const nanos = typeof v.nanoseconds === "number" ? v.nanoseconds : typeof v._nanoseconds === "number" ? v._nanoseconds : 0;
      return new Date(seconds * 1000 + Math.floor(nanos / 1e6)).toISOString();
    }
  }
  return null;
}

// Tolerant readers for legacy documents (fields may be missing or of the wrong type).
export const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
export const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
