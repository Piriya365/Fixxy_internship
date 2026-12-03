import { describe, expect, it } from "vitest";
import { addDays, bayLabel, buildDateStrip, todayInShop, weekdayOf } from "./booking";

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

  it("describes bays", () => {
    expect(bayLabel({ remaining: 2, available: true })).toBe("2 bays free");
    expect(bayLabel({ remaining: 1, available: true })).toBe("1 bay left");
    expect(bayLabel({ remaining: 0, available: false })).toBe("Full");
    expect(bayLabel({ remaining: 2, available: false })).toBe("Passed");
  });
});
