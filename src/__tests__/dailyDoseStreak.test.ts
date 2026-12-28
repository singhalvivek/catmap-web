// dailyDoseStreak.test — a kept streak is shown on its own day or rolled over from a done yesterday, moves on when today is done, and drives the banner
import { describe, expect, it } from "vitest";
import { isKeptStreak, streakAfterDone, streakBannerState, streakForToday } from "../app/cat-prep/lib/dailyDoseStreak";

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

describe("streakAfterDone", () => {
  it("adds today to an open streak kept today or rolled over from yesterday", () => {
    expect(streakAfterDone({ streak: 4, challengeDoneToday: false, date: today }, today)).toEqual({
      streak: 5,
      challengeDoneToday: true,
      date: today,
    });
    expect(streakAfterDone({ streak: 4, challengeDoneToday: true, date: "2026-12-27" }, today)).toEqual({
      streak: 5,
      challengeDoneToday: true,
      date: today,
    });
  });

  it("starts a streak at one from zero", () => {
    expect(streakAfterDone({ streak: 0, challengeDoneToday: false, date: today }, today)).toEqual({
      streak: 1,
      challengeDoneToday: true,
      date: today,
    });
  });

  it("leaves a streak already done today as it is", () => {
    expect(streakAfterDone({ streak: 4, challengeDoneToday: true, date: today }, today)).toEqual({
      streak: 4,
      challengeDoneToday: true,
      date: today,
    });
  });

  it("cannot say when the copy cannot", () => {
    expect(streakAfterDone({ streak: 4, challengeDoneToday: false, date: "2026-12-27" }, today)).toBeNull();
    expect(streakAfterDone(null, today)).toBeNull();
  });
});

describe("streakBannerState", () => {
  const kept = { streak: 4, challengeDoneToday: true, date: today };

  it("waits while hydrating and prompts a signed-out reader", () => {
    expect(streakBannerState("unknown", kept, false, false, today)).toEqual({ status: "loading" });
    expect(streakBannerState("signed_out", kept, false, false, today)).toEqual({ status: "signed-out" });
  });

  it("shows a usable copy, even after a failed load", () => {
    expect(streakBannerState("signed_in", kept, false, false, today)).toEqual({
      status: "ready",
      data: { streak: 4, challengeDoneToday: true },
    });
    expect(streakBannerState("signed_in", kept, true, false, today).status).toBe("ready");
  });

  it("waits for a first load, and prompts when it fails with nothing kept", () => {
    expect(streakBannerState("signed_in", null, false, false, today)).toEqual({ status: "loading" });
    expect(streakBannerState("signed_in", null, true, false, today)).toEqual({ status: "signed-out" });
  });

  it("keeps showing this page's own load after midnight instead of a skeleton", () => {
    const yesterdayOpen = { streak: 4, challengeDoneToday: false, date: "2026-12-27" };
    expect(streakBannerState("signed_in", yesterdayOpen, false, true, today)).toEqual({
      status: "ready",
      data: { streak: 4, challengeDoneToday: false },
    });
    expect(streakBannerState("signed_in", yesterdayOpen, false, false, today)).toEqual({ status: "loading" });
  });
});
