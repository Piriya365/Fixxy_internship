/** Environment variables read through ConfigService (see .env.example). All values are strings. */
export interface EnvVars {
  /** Firebase project id. In Cloud Functions it falls back to GCLOUD_PROJECT. Credentials come from GOOGLE_APPLICATION_CREDENTIALS (read by the Google SDK, not by us). */
  FIREBASE_PROJECT_ID?: string;
  GCLOUD_PROJECT?: string;
  PORT?: string;
  HOST?: string;
  ALLOWED_ORIGINS?: string;
  TRUST_PROXY?: string;
  NODE_ENV?: string;
  THROTTLE_LIMIT?: string;
  THROTTLE_TTL_SECONDS?: string;
}

export const DEFAULT_PORT = 4000;
export const DEFAULT_ALLOWED_ORIGINS = "http://localhost:3200";
export const DEFAULT_THROTTLE_LIMIT = 100;
export const DEFAULT_THROTTLE_TTL_SECONDS = 15 * 60;

export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? DEFAULT_ALLOWED_ORIGINS)
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter((o) => o.length > 0);
}

export function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Expected a positive integer in env, got "${raw}"`);
  return n;
}

/**
 * TRUST_PROXY = number of reverse-proxy hops in front of the API (e.g. 1 for nginx), or unset/0 for none.
 * Anything else (e.g. "true", "yes", "1.5") throws: "true" would trust a spoofed X-Forwarded-For and defeat rate limiting.
 */
export function parseTrustProxy(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") return 0;
  const trimmed = raw.trim();
  if (!/^\d{1,2}$/.test(trimmed)) {
    throw new Error(`TRUST_PROXY must be a whole number of proxy hops (e.g. 1), got "${raw}"`);
  }
  return Number(trimmed);
}
