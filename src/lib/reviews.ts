// reviews — pure: a student's spaced re-tries, built from their answer log; questions first answered wrong come back after 1, 3, 7 and 21 days
import type { AnswerLogEntry, ReviewableSource, ReviewCard } from "@/app/cat-prep/models/learner";
import { dateIST, daysBetween } from "./dateIST";

/** Days a card waits in each box after its last attempt. */
export const REVIEW_INTERVAL_DAYS = [1, 3, 7, 21] as const;
/** Mistakes older than this are not brought back: the student has moved on. */
export const REVIEW_WINDOW_DAYS = 120;
/** At most this many re-tries are offered a day, oldest due first, so a bad mock does not bury the plan. */
export const REVIEWS_PER_DAY = 20;
export const REVIEW_SOURCE = "review" as const;

const REVIEWABLE: ReadonlySet<string> = new Set<ReviewableSource>(["practice", "pyq_mock", "pyq_section"]);
const isReviewable = (source: string): source is ReviewableSource => REVIEWABLE.has(source);

/** The log key of a question's nth re-try (n from 1). */
export const reviewKey = (qid: string, n: number) => `${REVIEW_SOURCE}:${qid}:${n}`;

/** A `YYYY-MM-DD` date moved by whole days (calendar arithmetic, so no time zone enters). */
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

/** Entries must be oldest first, as fetchAnswerLog returns them. Retired cards are left out. */
export function buildReviewCards(entries: AnswerLogEntry[], now: Date): ReviewCard[] {
  const today = dateIST(now);
  const cards = new Map<string, ReviewCard>();
  const seen = new Set<string>();

  for (const e of entries) {
    if (e.source === REVIEW_SOURCE) {
      const card = cards.get(e.qid);
      if (!card) continue;
      const on = dateIST(e.at);
      card.retries += 1;
      card.lastAt = e.at.toISOString();
      if (e.correct && card.box >= REVIEW_INTERVAL_DAYS.length - 1) {
        cards.delete(e.qid);
        continue;
      }
      card.box = e.correct ? card.box + 1 : 0;
      card.dueOn = addDays(on, REVIEW_INTERVAL_DAYS[card.box]);
      continue;
    }

    // Only the first meeting with a question decides whether it is a mistake to come back to.
    if (seen.has(e.qid)) continue;
    seen.add(e.qid);
    if (e.correct || !isReviewable(e.source) || daysBetween(dateIST(e.at), today) > REVIEW_WINDOW_DAYS) continue;
    cards.set(e.qid, {
      qid: e.qid,
      source: e.source,
      setKey: e.setKey,
      qNum: e.qNum,
      topicKey: e.topicKey,
      section: e.section,
      difficulty: e.difficulty,
      box: 0,
      dueOn: addDays(dateIST(e.at), REVIEW_INTERVAL_DAYS[0]),
      retries: 0,
      lastAt: e.at.toISOString(),
    });
  }
  return [...cards.values()];
}

/** The cards due today or earlier, oldest due first. Callers cap them with reviewsLeftToday. */
export function dueReviews(cards: ReviewCard[], now: Date): ReviewCard[] {
  const today = dateIST(now);
  return cards.filter((c) => c.dueOn <= today).sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.lastAt.localeCompare(b.lastAt));
}

/** Re-tries still on offer today: the daily cap less those already answered today. */
export function reviewsLeftToday(entries: AnswerLogEntry[], now: Date): number {
  const today = dateIST(now);
  const done = entries.filter((e) => e.source === REVIEW_SOURCE && dateIST(e.at) === today).length;
  return Math.max(0, REVIEWS_PER_DAY - done);
}
