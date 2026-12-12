// dailyDoseQueries — server-side streak computation for the Daily Dose section.
// A day "counts" toward the streak if the user did that day's Daily Challenge.
import { getDb } from "./mongodb";
import { getTodayIST } from "./dateIST";

export type DailyDoseStreak = {
  streak: number;
  challengeDoneToday: boolean;
};

/** Returns the date `n` days before `dateStr` (YYYY-MM-DD), in UTC-safe arithmetic. */
function shiftDate(dateStr: string, deltaDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Compute the user's current Daily Dose streak plus today's completion flag.
 * Streak = count of consecutive days (ending today, or yesterday if today not yet done)
 * on which the user completed the challenge.
 */
export async function getDailyDoseStreak(uid: string): Promise<DailyDoseStreak> {
  const db = await getDb();
  const done = new Set(
    (await db.collection("quiz_attempts").distinct("date", { userId: uid })) as string[],
  );

  const today = getTodayIST();
  const yesterday = shiftDate(today, -1);
  const challengeDoneToday = done.has(today);

  // Anchor the streak at today if done, otherwise at yesterday (today still open).
  let cursor: string;
  if (done.has(today)) {
    cursor = today;
  } else if (done.has(yesterday)) {
    cursor = yesterday;
  } else {
    return { streak: 0, challengeDoneToday };
  }

  let streak = 0;
  while (done.has(cursor)) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }

  return { streak, challengeDoneToday };
}
