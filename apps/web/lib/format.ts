import { SHOP_TIMEZONE } from "@fixxy/shared";

const bahtFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 1500 -> "฿1,500" */
export function baht(amount: number): string {
  return `฿${bahtFormat.format(Math.round(amount))}`;
}

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** ISO timestamp -> "3 Dec 2026, 14:05" in shop time. Returns "" for unparsable input. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateTimeFormat.format(d);
}

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TIMEZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** "2026-12-03" -> "Thu 3 Dec" (the date is a shop-local calendar day, not an instant). */
export function formatDay(date: string): string {
  const d = new Date(`${date}T12:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? date : dayFormat.format(d).replace(",", "");
}

const shortDayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TIMEZONE, day: "numeric", month: "short" });
export function formatShortDay(date: string): string {
  const d = new Date(`${date}T12:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? date : shortDayFormat.format(d);
}

/** Short stable "part number" derived from an id, e.g. "P/N 4F2A9C". */
export function partNumber(id: string): string {
  return `P/N ${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
