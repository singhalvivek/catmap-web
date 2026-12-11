// dailyPool.test — the daily challenge's day number, subject rotation and pool walk
import { describe, it, expect } from "vitest";
import { dayNumber, pickForDay } from "../lib/dailyPool";
import { DAILY_CHALLENGE_START } from "../constants/dailyChallenge";

const sizes = { VARC: 125, DILR: 145, QA: 134 } as const;
const size = (s: keyof typeof sizes) => sizes[s];

describe("dayNumber", () => {
  it("counts whole days from the start, across month and year ends", () => {
    expect(dayNumber(DAILY_CHALLENGE_START)).toBe(0);
    expect(dayNumber("2026-12-31", "2026-12-11")).toBe(20);
    expect(dayNumber("2027-01-01", "2026-12-31")).toBe(1);
    expect(dayNumber("2026-12-10", "2026-12-11")).toBe(-1);
  });

  it("refuses anything that isn't YYYY-MM-DD", () => {
    expect(() => dayNumber("11/12/2026")).toThrow();
  });
});

describe("pickForDay", () => {
  it("rotates VARC, DILR, QA", () => {
    expect([0, 1, 2, 3, 4, 5].map((d) => pickForDay(d, size)?.subject)).toEqual(["VARC", "DILR", "QA", "VARC", "DILR", "QA"]);
  });

  it("walks each subject's pool in order", () => {
    expect([0, 3, 6].map((d) => pickForDay(d, size)?.order)).toEqual([0, 1, 2]);
    expect([1, 4, 7].map((d) => pickForDay(d, size)?.order)).toEqual([0, 1, 2]);
  });

  it("repeats no unit within 370 days", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 370; d++) {
      const p = pickForDay(d, size)!;
      const key = `${p.subject}:${p.order}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("starts a subject's pool again once it is used up", () => {
    expect(pickForDay(3 * 125, size)).toEqual({ subject: "VARC", order: 0 });
  });

  it("treats days before the start as day 0, and an empty pool as no challenge", () => {
    expect(pickForDay(-5, size)).toEqual({ subject: "VARC", order: 0 });
    expect(pickForDay(1, () => 0)).toBeNull();
  });
});
