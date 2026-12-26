// reviews.test — questions first answered wrong come back after 1, 3, 7 and 21 days; right re-tries climb, wrong ones start over
import { describe, expect, it } from "vitest";
import { REVIEWS_PER_DAY, buildReviewCards, dueReviews, reviewKey, reviewsLeftToday } from "@/lib/reviews";
import type { AnswerLogEntry } from "@/app/cat-prep/models/learner";

const day = (d: string) => new Date(`${d}T10:00:00+05:30`);
const entry = (qid: string, at: string, correct: boolean, over: Partial<AnswerLogEntry> = {}): AnswerLogEntry => ({
  uid: "u", key: `practice:${qid}`, source: "practice", setKey: "quant-arithmetics-percentages", qNum: 3, qid, topicKey: "percentages",
  section: "QA", correct, difficulty: 0, timeSec: 60, imported: false, at: day(at), ...over,
});
const retry = (qid: string, at: string, correct: boolean, n: number) => entry(qid, at, correct, { source: "review", key: reviewKey(qid, n) });

describe("buildReviewCards", () => {
  it("makes a card of a question first answered wrong, due the next day; none of one answered right", () => {
    const cards = buildReviewCards([entry("a", "2026-12-01", false), entry("b", "2026-12-01", true)], day("2026-12-02"));
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ qid: "a", box: 0, dueOn: "2026-12-02", retries: 0 });
  });

  it("moves a card up a box on a right re-try and back to the start on a wrong one", () => {
    const up = buildReviewCards([entry("a", "2026-12-01", false), retry("a", "2026-12-02", true, 1)], day("2026-12-03"))[0];
    expect(up).toMatchObject({ box: 1, dueOn: "2026-12-05", retries: 1 });
    const back = buildReviewCards([entry("a", "2026-12-01", false), retry("a", "2026-12-02", true, 1), retry("a", "2026-12-05", false, 2)], day("2026-12-06"))[0];
    expect(back).toMatchObject({ box: 0, dueOn: "2026-12-06", retries: 2 });
  });

  it("retires a card answered right after 21 days", () => {
    const log = [entry("a", "2026-01-01", false), retry("a", "2026-01-02", true, 1), retry("a", "2026-01-05", true, 2), retry("a", "2026-01-12", true, 3), retry("a", "2026-02-02", true, 4)];
    expect(buildReviewCards(log, day("2026-02-03"))).toHaveLength(0);
  });

  it("leaves out daily sets and mistakes too old to bring back", () => {
    const log = [entry("d", "2026-12-01", false, { source: "daily" }), entry("old", "2026-01-01", false)];
    expect(buildReviewCards(log, day("2026-12-02"))).toHaveLength(0);
  });
});

describe("dueReviews", () => {
  it("offers the cards due by today, oldest first", () => {
    const log = [entry("a", "2026-12-03", false), entry("b", "2026-12-01", false), entry("c", "2026-12-05", false)];
    expect(dueReviews(buildReviewCards(log, day("2026-12-05")), day("2026-12-05")).map((c) => c.qid)).toEqual(["b", "a"]);
  });

  it("caps re-tries for the whole day, counting those already answered today", () => {
    const answered = Array.from({ length: 5 }, (_, i) => retry(`q${i}`, "2026-12-05", true, 1));
    expect(reviewsLeftToday(answered, day("2026-12-05"))).toBe(REVIEWS_PER_DAY - 5);
    expect(reviewsLeftToday(answered, day("2026-12-06"))).toBe(REVIEWS_PER_DAY);
  });
});
