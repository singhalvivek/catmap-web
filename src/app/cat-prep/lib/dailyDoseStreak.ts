// dailyDoseStreak — the Daily Dose streak as kept for a return visit: what that copy says about today, how a finished set moves it, and what the banner shows (P013)
import { shiftDate } from "@/lib/dateIST";
import type { DailyDoseStreak } from "@/lib/dailyDoseQueries";
import type { AuthSession } from "./authSession";

export type StreakData = DailyDoseStreak;

/** A streak as the API returned it, with the IST day it was loaded on. */
export type KeptStreak = StreakData & { date: string };

export type StreakBannerState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "ready"; data: StreakData };

export function isKeptStreak(value: unknown): value is KeptStreak {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.streak === "number" && typeof v.challengeDoneToday === "boolean" && typeof v.date === "string";
}

/**
 * The streak turns over at IST midnight, so a kept copy is only good for its own day, with one
 * exception: if yesterday's set was done, today's streak is that same count with today still
 * open, which is what the server says unless today's set was done on another device. Anything
 * else (yesterday not done, older) cannot be told apart from a broken streak, so it waits for
 * the server.
 */
export function streakForToday(kept: KeptStreak | null, today: string): StreakData | null {
  if (!kept) return null;
  if (kept.date === today) return { streak: kept.streak, challengeDoneToday: kept.challengeDoneToday };
  if (kept.date === shiftDate(today, -1) && kept.challengeDoneToday) {
    return { streak: kept.streak, challengeDoneToday: false };
  }
  return null;
}

/**
 * The kept streak after today's set is finished, by the server's own rule: an open today on a
 * live streak becomes one more, done. Null when the copy cannot say (then it is dropped).
 */
export function streakAfterDone(kept: KeptStreak | null, today: string): KeptStreak | null {
  const before = streakForToday(kept, today);
  if (!before) return null;
  if (before.challengeDoneToday) return { ...before, date: today };
  return { streak: before.streak + 1, challengeDoneToday: true, date: today };
}

/**
 * `fresh` data from this page load that has gone out of date (the page was left open past
 * midnight) still shows, as it did before, rather than a skeleton nothing would replace.
 */
export function streakBannerState(
  status: AuthSession["status"],
  kept: KeptStreak | null,
  failed: boolean,
  fresh: boolean,
  today: string
): StreakBannerState {
  if (status === "unknown") return { status: "loading" };
  if (status === "signed_out") return { status: "signed-out" };
  const forToday = streakForToday(kept, today);
  if (forToday) return { status: "ready", data: forToday };
  if (fresh && kept) return { status: "ready", data: { streak: kept.streak, challengeDoneToday: kept.challengeDoneToday } };
  // As before: a streak that cannot be loaded reads as how to start one.
  return failed ? { status: "signed-out" } : { status: "loading" };
}
