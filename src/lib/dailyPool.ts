// dailyPool — which daily_pool unit a date gets: day number, subject rotation and position in that subject's pool
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { DAILY_CHALLENGE_START, DAILY_ROTATION } from "@/constants/dailyChallenge";

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whole days from `start` to `date`, both `YYYY-MM-DD`; negative before the start. */
export function dayNumber(date: string, start: string = DAILY_CHALLENGE_START): number {
  if (!ISO_DATE.test(date) || !ISO_DATE.test(start)) throw new Error(`Not a YYYY-MM-DD date: ${date} / ${start}`);
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS);
}

// Days before the start count as the start.
const clamp = (day: number) => Math.max(0, day);

/** The subject a day gets: each comes round every third day. */
export function subjectForDay(day: number): PyqSection {
  return DAILY_ROTATION[clamp(day) % DAILY_ROTATION.length];
}

/** The day's position in its subject's pool, which it walks in order and starts again once used up. */
export function orderForDay(day: number, poolSize: number): number | null {
  if (poolSize <= 0) return null;
  return Math.floor(clamp(day) / DAILY_ROTATION.length) % poolSize;
}
