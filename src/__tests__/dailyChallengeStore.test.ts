// dailyChallengeStore.test — saving today's result moves the kept streak on (or drops it when it cannot say), drops the kept profile, and touches nothing for another account
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyChallengeResult } from "../app/cat-prep/models/dailyChallenge";

const h = vi.hoisted(() => ({
  saved: true,
  kept: null as unknown,
  written: [] as unknown[][],
  forgotten: [] as unknown[][],
  today: "2026-12-28",
}));

vi.mock("../app/cat-prep/lib/sectionedTestStore", () => ({
  saveResultLocally: () => h.saved,
  getLocalResult: () => null,
  getStoredResult: async () => null,
  getDraft: () => null,
  saveDraft: () => {},
  clearDraft: () => {},
}));
vi.mock("../app/cat-prep/lib/userDataCache", () => ({
  readUserCache: () => h.kept,
  writeUserCache: (...args: unknown[]) => void h.written.push(args),
  forgetUserCache: (...args: unknown[]) => void h.forgotten.push(args),
}));
vi.mock("@/lib/dateIST", async (original) => ({
  ...(await original<typeof import("../lib/dateIST")>()),
  getTodayIST: () => h.today,
}));

import { saveResultLocally } from "../app/cat-prep/lib/dailyChallengeStore";
import { USER_CACHE } from "../constants/userCache";

const result = {} as DailyChallengeResult;

beforeEach(() => {
  h.saved = true;
  h.kept = null;
  h.written = [];
  h.forgotten = [];
});

describe("dailyChallengeStore.saveResultLocally", () => {
  it("moves today's kept streak on by one, done", () => {
    h.kept = { streak: 4, challengeDoneToday: false, date: h.today };
    saveResultLocally("u1", h.today, result);
    expect(h.written).toEqual([[USER_CACHE.streak, "u1", { streak: 5, challengeDoneToday: true, date: h.today }]]);
    expect(h.forgotten).toEqual([[USER_CACHE.profile, "u1"]]);
  });

  it("drops the kept streak when it cannot say, or the result is for another day", () => {
    saveResultLocally("u1", h.today, result);
    h.kept = { streak: 4, challengeDoneToday: false, date: h.today };
    saveResultLocally("u1", "2026-12-27", result);
    expect(h.written).toEqual([]);
    expect(h.forgotten).toEqual([
      [USER_CACHE.streak, "u1"],
      [USER_CACHE.profile, "u1"],
      [USER_CACHE.streak, "u1"],
      [USER_CACHE.profile, "u1"],
    ]);
  });

  it("touches no kept data when the result was not kept for this account", () => {
    h.saved = false;
    h.kept = { streak: 4, challengeDoneToday: false, date: h.today };
    saveResultLocally("u1", h.today, result);
    expect(h.written).toEqual([]);
    expect(h.forgotten).toEqual([]);
  });
});
