import { describe, expect, it } from "vitest";
import { addDays, calendarDateIn, daysBetween } from "./dates";

describe("dates", () => {
  it("computes today in the library timezone, not UTC", () => {
    // 2026-03-01 22:30 UTC is already 2026-03-02 in Cairo (UTC+2).
    const instant = new Date("2026-03-01T22:30:00Z");
    expect(calendarDateIn("Africa/Cairo", instant)).toBe("2026-03-02");
    expect(calendarDateIn("UTC", instant)).toBe("2026-03-01");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-01-25", 14)).toBe("2026-02-08");
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("counts whole days between dates", () => {
    expect(daysBetween("2026-02-01", "2026-02-07")).toBe(6);
    expect(daysBetween("2026-02-07", "2026-02-01")).toBe(-6);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });

  it("rejects malformed dates", () => {
    expect(() => addDays("2026-2-1", 1)).toThrow();
  });
});
