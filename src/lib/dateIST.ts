// dateIST — IST (UTC+5:30) date helpers shared by every Daily Dose surface and the pages' "Updated" line
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Today's date as `YYYY-MM-DD` in IST, so the day turns over when Indian users expect it to. */
export function getTodayIST(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The date `deltaDays` days from `dateStr` (YYYY-MM-DD), in UTC-safe arithmetic. */
export function shiftDate(dateStr: string, deltaDays: number): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Calendar year and 0-based month in IST, so browser and server (UTC) agree at month ends. */
export function yearMonthIST(now: Date = new Date()): { year: number; month: number } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth() };
}

/**
 * Formats a `YYYY-MM-DD` date for display, pinned to IST. Derived from the date
 * string rather than the clock, so it always agrees with `getTodayIST()` and
 * renders identically on server and client regardless of the viewer's timezone.
 */
export function formatISTDateLong(date: string): string {
  return new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

/** A `YYYY-MM-DD` date as "30 December 2026", pinned to IST like formatISTDateLong. */
export function formatISTDateFull(date: string): string {
  return new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/**
 * A span of time as words: "45s", "3m", "3m 20s", "1h 2m 5s".
 *
 * There were three copies of this, in DailyChallengeCard, ResultView,
 * QuestionReviewCard and SectionSummaryRow, two of them identical and one
 * handling hours. This is the one that handles hours. SectionHeader has a
 * fourth function of the same name that is not this one at all - it renders a
 * running countdown as m:ss, which is a clock rather than a duration, and it
 * stays where it is.
 */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return s === 0 ? `${m}m` : `${m}m ${s}s`;
  return `${s}s`;
}
