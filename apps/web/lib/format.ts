import { SHOP_TIMEZONE } from "@fixxy/shared";
import { INTL_LOCALE } from "@/i18n/routing";

const bahtFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 1500 -> "฿1,500" */
export function baht(amount: number): string {
  return `฿${bahtFormat.format(Math.round(amount))}`;
}

type Locale = keyof typeof INTL_LOCALE;

/** Formatters are costly to build; keep one per locale and pattern. */
const cache = new Map<string, Intl.DateTimeFormat>();
function dateFormat(locale: Locale, key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const id = `${locale}:${key}`;
  let f = cache.get(id);
  if (!f) {
    f = new Intl.DateTimeFormat(INTL_LOCALE[locale], { timeZone: SHOP_TIMEZONE, ...options });
    cache.set(id, f);
  }
  return f;
}

/** ISO timestamp -> "3 Dec 2026, 14:05" / "3 ธ.ค. 2569 14:05" in shop time. Returns "" for unparsable input. */
export function formatDateTime(iso: string, locale: Locale = "en"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return dateFormat(locale, "dt", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

/** "2026-12-03" -> "Thu 3 Dec" / "พฤหัส 3 ธ.ค." (the date is a shop-local calendar day, not an instant). */
export function formatDay(date: string, locale: Locale = "en"): string {
  const d = new Date(`${date}T12:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? date : dateFormat(locale, "day", { weekday: "short", day: "numeric", month: "short" }).format(d).replace(",", "");
}

/** "2026-12-03" -> "3 Dec" / "3 ธ.ค." */
export function formatShortDay(date: string, locale: Locale = "en"): string {
  const d = new Date(`${date}T12:00:00+07:00`);
  return Number.isNaN(d.getTime()) ? date : dateFormat(locale, "short", { day: "numeric", month: "short" }).format(d);
}

/** Short stable "part number" derived from an id, e.g. "P/N 4F2A9C". */
export function partNumber(id: string): string {
  return `P/N ${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
}

/** English only: Thai text uses ICU messages instead (Thai has no plural forms). */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
