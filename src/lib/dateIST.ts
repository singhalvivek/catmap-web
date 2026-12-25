// dateIST — IST (UTC+5:30) date helpers shared by every Daily Dose surface and the personal plan
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Today's date as `YYYY-MM-DD` in IST, so the day turns over when Indian users expect it to. */
export function getTodayIST(): string {
  return dateIST(new Date());
}

/** A moment's calendar date as `YYYY-MM-DD` in IST. */
export function dateIST(at: Date): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** A moment's hour of day (0–23) in IST. */
export function hourIST(at: Date): number {
  return new Date(at.getTime() + IST_OFFSET_MS).getUTCHours();
}

/** Whole days from one `YYYY-MM-DD` date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

/** A `YYYY-MM-DD` date as "28 Nov 2027", pinned to IST: for dates months away, where the year matters. */
export function formatISTDate(date: string): string {
  return new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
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
