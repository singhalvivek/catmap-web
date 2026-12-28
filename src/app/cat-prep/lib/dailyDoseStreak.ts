// dailyDoseStreak — the Daily Dose streak as kept for a return visit, and what that copy can say about today (P013)
import { shiftDate } from "@/lib/dateIST";

export type StreakData = {
  streak: number;
  challengeDoneToday: boolean;
};

/** A streak as the API returned it, with the IST day it was loaded on. */
export type KeptStreak = StreakData & { date: string };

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
