import { BOOKING_WINDOW_DAYS, SHOP_TIMEZONE, type SlotAvailability } from "@fixxy/shared";
import { INTL_LOCALE, type Locale } from "@/i18n/routing";

const isoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date in shop time as YYYY-MM-DD. */
export function todayInShop(now: Date = new Date()): string {
  return isoDay.format(now);
}

function parseDay(date: string): Date {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, days: number): string {
  const d = parseDay(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday. */
export function weekdayOf(date: string): number {
  return parseDay(date).getUTCDay();
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

// Other languages take their short names from Intl ("พฤ.", "ธ.ค."). The dates are UTC midnights, so format in UTC.
const weekdayName = new Map<Locale, Intl.DateTimeFormat>();
const monthName = new Map<Locale, Intl.DateTimeFormat>();
function shortName(cache: Map<Locale, Intl.DateTimeFormat>, locale: Locale, part: "weekday" | "month", d: Date): string {
  let f = cache.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(INTL_LOCALE[locale], { timeZone: "UTC", ...(part === "weekday" ? { weekday: "short" } : { month: "short" }) });
    cache.set(locale, f);
  }
  return f.format(d);
}

export interface DateCell {
  date: string;
  /** Short weekday name in the strip's language, e.g. "Thu" / "พฤ.". */
  weekday: string;
  day: number;
  /** Short month name in the strip's language, e.g. "Dec" / "ธ.ค.". */
  month: string;
  /** The workshop is closed on Sundays. */
  closed: boolean;
  isToday: boolean;
  /** First cell, or the 1st of a month: the strip prints the month name here. */
  startsMonth: boolean;
}

/** today .. today + windowDays inclusive (the API accepts exactly this range). */
export function buildDateStrip(today: string, windowDays: number = BOOKING_WINDOW_DAYS, locale: Locale = "en"): DateCell[] {
  const cells: DateCell[] = [];
  for (let i = 0; i <= windowDays; i++) {
    const date = addDays(today, i);
    const d = parseDay(date);
    cells.push({
      date,
      weekday: locale === "en" ? (WEEKDAYS[d.getUTCDay()] ?? "Mon") : shortName(weekdayName, locale, "weekday", d),
      day: d.getUTCDate(),
      month: locale === "en" ? (MONTHS[d.getUTCMonth()] ?? "Jan") : shortName(monthName, locale, "month", d),
      closed: d.getUTCDay() === 0,
      isToday: i === 0,
      startsMonth: i === 0 || d.getUTCDate() === 1,
    });
  }
  return cells;
}

/** A translator for the `booking.slots` messages: useTranslations("booking.slots"). */
export type BayT = (key: "bays.full" | "bays.passed" | "bays.free", values?: { count: number }) => string;

/** Short human text for a slot's remaining bays ("2 bays free", "Full"), in the translator's language. */
export function bayLabel(slot: Pick<SlotAvailability, "remaining" | "available">, t: BayT): string {
  if (slot.remaining <= 0) return t("bays.full");
  if (!slot.available) return t("bays.passed");
  return t("bays.free", { count: slot.remaining });
}
