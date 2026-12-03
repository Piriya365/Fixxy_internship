import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, isValidDateString, shopDayStart, shopNow } from "./time.js";

describe("shop time helpers (Asia/Bangkok)", () => {
  it("shopNow matches Intl for a spread of instants", () => {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    for (const iso of ["2026-12-02T03:30:00Z", "2026-12-02T16:59:00Z", "2026-12-02T17:00:00Z", "2027-02-28T23:59:00Z", "2028-02-28T17:00:00Z"]) {
      const parts = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
      expect(shopNow(new Date(iso))).toEqual({
        date: `${parts.year}-${parts.month}-${parts.day}`,
        time: `${parts.hour}:${parts.minute}`,
      });
    }
  });

  it("rolls over to the next day at 17:00 UTC", () => {
    expect(shopNow(new Date("2026-12-02T16:59:59Z")).date).toBe("2026-12-02");
    expect(shopNow(new Date("2026-12-02T17:00:00Z"))).toEqual({ date: "2026-12-03", time: "00:00" });
  });

  it("validates real calendar dates only", () => {
    expect(isValidDateString("2028-02-29")).toBe(true);
    expect(isValidDateString("2027-02-29")).toBe(false);
    expect(isValidDateString("2026-04-31")).toBe(false);
    expect(isValidDateString("2026-4-1")).toBe(false);
    expect(isValidDateString("")).toBe(false);
  });

  it("addDays crosses month and year boundaries", () => {
    expect(addDays("2026-12-02", 30)).toBe("2027-01-01");
    expect(addDays("2026-12-02", -13)).toBe("2026-11-19");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("dayOfWeek: Sunday is 0", () => {
    expect(dayOfWeek("2026-12-06")).toBe(0);
    expect(dayOfWeek("2026-12-02")).toBe(3);
  });

  it("shopDayStart is midnight Bangkok expressed in UTC", () => {
    expect(shopDayStart("2026-11-19").toISOString()).toBe("2026-11-18T17:00:00.000Z");
  });
});
