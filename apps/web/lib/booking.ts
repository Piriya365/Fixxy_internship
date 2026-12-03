import { BOOKING_WINDOW_DAYS, SHOP_TIMEZONE, type SlotAvailability } from "@fixxy/shared";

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

export interface DateCell {
  date: string;
  weekday: (typeof WEEKDAYS)[number];
  day: number;
  month: (typeof MONTHS)[number];
  /** The workshop is closed on Sundays. */
  closed: boolean;
  isToday: boolean;
  /** First cell, or the 1st of a month: the strip prints the month name here. */
  startsMonth: boolean;
}

/** today .. today + windowDays inclusive (the API accepts exactly this range). */
export function buildDateStrip(today: string, windowDays: number = BOOKING_WINDOW_DAYS): DateCell[] {
  const cells: DateCell[] = [];
  for (let i = 0; i <= windowDays; i++) {
    const date = addDays(today, i);
    const d = parseDay(date);
    cells.push({
      date,
      weekday: WEEKDAYS[d.getUTCDay()] ?? "Mon",
      day: d.getUTCDate(),
      month: MONTHS[d.getUTCMonth()] ?? "Jan",
      closed: d.getUTCDay() === 0,
      isToday: i === 0,
      startsMonth: i === 0 || d.getUTCDate() === 1,
    });
  }
  return cells;
}

/** Short human text for a slot's remaining bays. */
export function bayLabel(slot: Pick<SlotAvailability, "remaining" | "available">): string {
  if (slot.remaining <= 0) return "Full";
  if (!slot.available) return "Passed";
  return slot.remaining === 1 ? "1 bay left" : `${slot.remaining} bays free`;
}
