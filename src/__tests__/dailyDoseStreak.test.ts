// dailyDoseStreak.test — a kept streak is shown on its own day, rolled over from a done yesterday, and otherwise left to the server
import { describe, expect, it } from "vitest";
import { isKeptStreak, streakForToday } from "../app/cat-prep/lib/dailyDoseStreak";

const today = "2026-12-28";

describe("streakForToday", () => {
  it("shows a copy kept today as it is", () => {
    expect(streakForToday({ streak: 4, challengeDoneToday: true, date: today }, today)).toEqual({
      streak: 4,
      challengeDoneToday: true,
    });
  });

  it("rolls yesterday's done streak over with today still open", () => {
    expect(streakForToday({ streak: 4, challengeDoneToday: true, date: "2026-12-27" }, today)).toEqual({
      streak: 4,
      challengeDoneToday: false,
    });
  });

  it("rolls over across a month and a year", () => {
    expect(streakForToday({ streak: 2, challengeDoneToday: true, date: "2026-12-31" }, "2027-01-01")).toEqual({
      streak: 2,
      challengeDoneToday: false,
    });
  });

  it("waits for the server when yesterday was not done, or the copy is older", () => {
    expect(streakForToday({ streak: 4, challengeDoneToday: false, date: "2026-12-27" }, today)).toBeNull();
    expect(streakForToday({ streak: 4, challengeDoneToday: true, date: "2026-12-26" }, today)).toBeNull();
    expect(streakForToday(null, today)).toBeNull();
  });
});

describe("isKeptStreak", () => {
  it("accepts a kept streak and rejects anything else", () => {
    expect(isKeptStreak({ streak: 1, challengeDoneToday: false, date: today })).toBe(true);
    expect(isKeptStreak({ streak: 1, challengeDoneToday: false })).toBe(false);
    expect(isKeptStreak({ streak: "1", challengeDoneToday: false, date: today })).toBe(false);
    expect(isKeptStreak(null)).toBe(false);
  });
});
