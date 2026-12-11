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

/**
 * The subject and pool position for a day. Each subject comes round every third day and walks its own pool in
 * order, starting again when the pool is used up. Days before the start count from the start.
 */
export function pickForDay(day: number, poolSize: (subject: PyqSection) => number): { subject: PyqSection; order: number } | null {
  const d = Math.max(0, day);
  const subject = DAILY_ROTATION[d % DAILY_ROTATION.length];
  const size = poolSize(subject);
  if (size <= 0) return null;
  return { subject, order: Math.floor(d / DAILY_ROTATION.length) % size };
}
