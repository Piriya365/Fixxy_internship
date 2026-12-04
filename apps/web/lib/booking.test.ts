import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";
import { addDays, bayLabel, buildDateStrip, todayInShop, weekdayOf } from "./booking";

const slots = (locale: "en" | "th") => createTranslator({ locale, messages: MESSAGES[locale], namespace: "booking.slots" });

describe("booking dates", () => {
  it("uses the Bangkok calendar day, not UTC", () => {
    // 18:00 UTC on 3 Dec is already 01:00 on 4 Dec in Bangkok.
    expect(todayInShop(new Date("2026-12-03T18:00:00Z"))).toBe("2026-12-04");
    expect(todayInShop(new Date("2026-12-03T16:59:00Z"))).toBe("2026-12-03");
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("builds today..today+30 with Sundays closed", () => {
    const cells = buildDateStrip("2026-12-03");
    expect(cells).toHaveLength(31);
    expect(cells[0]).toMatchObject({ date: "2026-12-03", weekday: "Thu", isToday: true, startsMonth: true });
    expect(cells.at(-1)?.date).toBe("2027-01-02");
    expect(cells.filter((c) => c.closed).every((c) => weekdayOf(c.date) === 0)).toBe(true);
    expect(cells.find((c) => c.date === "2026-12-06")?.closed).toBe(true);
    expect(cells.find((c) => c.date === "2027-01-01")?.startsMonth).toBe(true);
  });

  it("names days and months in Thai for the Thai strip", () => {
    const [first] = buildDateStrip("2026-12-03", 0, "th");
    expect(first).toMatchObject({ date: "2026-12-03", weekday: "พฤหัส", day: 3, month: "ธ.ค." });
  });

  it("describes bays", () => {
    const t = slots("en");
    expect(bayLabel({ remaining: 2, available: true }, t)).toBe("2 bays free");
    expect(bayLabel({ remaining: 1, available: true }, t)).toBe("1 bay left");
    expect(bayLabel({ remaining: 0, available: false }, t)).toBe("Full");
    expect(bayLabel({ remaining: 2, available: false }, t)).toBe("Passed");
  });

  it("describes bays in Thai", () => {
    const t = slots("th");
    expect(bayLabel({ remaining: 2, available: true }, t)).toBe("ว่าง 2 ช่อง");
    expect(bayLabel({ remaining: 1, available: true }, t)).toBe("เหลือ 1 ช่อง");
    expect(bayLabel({ remaining: 0, available: false }, t)).toBe("เต็ม");
  });
});
