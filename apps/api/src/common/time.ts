/**
 * The shop runs on Asia/Bangkok (SHOP_TIMEZONE in @fixxy/shared), which is a fixed UTC+7 (Thailand has no DST), so plain offset math is exact
 * and keeps these helpers pure and dependency-free. Guarded by a test against Intl.
 */
export const SHOP_UTC_OFFSET_HOURS = 7;

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export interface ShopNow {
  date: string; // YYYY-MM-DD in Asia/Bangkok
  time: string; // HH:MM in Asia/Bangkok
}

export function shopNow(now: Date): ShopNow {
  const iso = new Date(now.getTime() + SHOP_UTC_OFFSET_HOURS * HOUR_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-30 etc.). */
export function isValidDateString(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Add whole days to a YYYY-MM-DD string. */
export function addDays(date: string, days: number): string {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date ${date}`);
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * DAY_MS);
  return dt.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday for a YYYY-MM-DD calendar date. */
export function dayOfWeek(date: string): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date ${date}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
}

/** The UTC instant at which the given Asia/Bangkok calendar day starts. */
export function shopDayStart(date: string): Date {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date ${date}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - SHOP_UTC_OFFSET_HOURS * HOUR_MS);
}
