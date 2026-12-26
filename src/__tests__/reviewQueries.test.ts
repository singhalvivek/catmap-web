// reviewQueries.test — what the re-try player is shown (never the answer), and how one re-try is checked against the schedule, graded and logged
import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnswerLogEntry } from "@/app/cat-prep/models/learner";

const { db } = vi.hoisted(() => {
  const state = {
    log: [] as unknown[],
    rcDoc: null as unknown,
    writes: [] as { updateOne: { filter: unknown; update: { $setOnInsert: Record<string, unknown> } } }[],
  };
  const cursor = (rows: () => unknown[]) => {
    const c = {
      project: () => c,
      sort: () => c,
      limit: () => c,
      toArray: async () => rows(),
    };
    return c;
  };
  return {
    db: {
      state,
      collection: (name: string) => ({
        // vi.hoisted runs before imports, so the collection names are spelled out. fetchAnswerLog reads newest first and reverses.
        find: () => cursor(() => (name === "answer_log" ? [...state.log].reverse() : [])),
        findOne: async () => (name === "percentyl_rcs" ? state.rcDoc : null),
        createIndexes: async () => [],
        bulkWrite: async (ops: typeof state.writes) => {
          state.writes.push(...ops);
          return { upsertedCount: ops.length };
        },
      }),
    },
  };
});

vi.mock("@/lib/mongodb", () => ({ getDb: vi.fn(async () => db) }));

import { fetchDueReviews, gradeReview, REVIEW_REJECTION } from "@/lib/reviewQueries";
import { parseReviewGradeRequest } from "@/lib/reviewInput";

const UID = "student-1";
const NOW = new Date("2026-12-26T06:00:00Z");
const DAY = 86400000;
const RC_ID = new ObjectId("65a000000000000000000001");
const QID = `${RC_ID.toString()}#1`;
const SET_KEY = "varc-rc-1";
const EXPLANATION = "The author says so in the second paragraph.";

const RC_DOC = {
  _id: RC_ID,
  section: "VARC",
  chapter: "Reading Comprehension",
  rc_number: 1,
  level: "Medium",
  passage_paragraphs: ["First paragraph.", "Second paragraph."],
  para_summaries: [],
  questions: [
    { number: 1, question: "What does the author claim?", options: { A: "a", B: "b", C: "c", D: "d" }, correct_answer: "B", explanation: EXPLANATION },
    { number: 2, question: "Which is true?", options: { A: "a", B: "b", C: "c", D: "d" }, correct_answer: "C", explanation: null },
  ],
};

function entry(over: Partial<AnswerLogEntry>): AnswerLogEntry {
  return {
    uid: UID,
    key: `practice:${QID}`,
    source: "practice",
    setKey: SET_KEY,
    qNum: 1,
    qid: QID,
    topicKey: "rc",
    section: "VARC",
    correct: false,
    difficulty: 0.5,
    timeSec: 90,
    imported: false,
    at: new Date(NOW.getTime() - 2 * DAY),
    ...over,
  };
}

beforeEach(() => {
  db.state.log = [entry({})];
  db.state.rcDoc = RC_DOC;
  db.state.writes = [];
});

describe("fetchDueReviews", () => {
  it("shows a due question with its passage and options, and nothing that gives the answer away", async () => {
    const res = await fetchDueReviews(UID, NOW);
    expect(res.count).toBe(1);
    const [item] = res.items;
    expect(item).toMatchObject({ qid: QID, source: "practice", section: "VARC", answerKind: "mcq", retries: 0 });
    expect(item.material?.content.text).toBe("First paragraph.\n\nSecond paragraph.");
    expect(item.question.text).toBe("What does the author claim?");
    expect(item.options?.map((o) => o.key)).toEqual(["A", "B", "C", "D"]);
    const json = JSON.stringify(res);
    expect(json).not.toContain("correct_answer");
    expect(json).not.toContain(EXPLANATION);
  });

  it("leaves out a question answered wrong today: it is due tomorrow", async () => {
    db.state.log = [entry({ at: NOW })];
    expect(await fetchDueReviews(UID, NOW)).toEqual({ count: 0, items: [] });
  });

  it("leaves out a card whose question has gone", async () => {
    db.state.rcDoc = null;
    expect((await fetchDueReviews(UID, NOW)).items).toEqual([]);
  });
});

describe("gradeReview", () => {
  it("grades a right answer on the server and logs it as the first re-try", async () => {
    const out = await gradeReview(UID, { qid: QID, given: "B", timeSec: 40 }, NOW);
    expect(out).toEqual({ ok: true, result: { correct: true, correctAnswer: "B", solution: expect.objectContaining({ text: EXPLANATION }) } });
    expect(db.state.writes).toHaveLength(1);
    const logged = db.state.writes[0].updateOne.update.$setOnInsert;
    expect(logged).toEqual({
      uid: UID,
      key: `review:${QID}:1`,
      source: "review",
      setKey: SET_KEY,
      qNum: 1,
      qid: QID,
      topicKey: "rc",
      section: "VARC",
      correct: true,
      difficulty: 0.5,
      timeSec: 40,
      imported: false,
      at: NOW,
    });
  });

  it("logs a wrong answer as wrong and still returns the key", async () => {
    const out = await gradeReview(UID, { qid: QID, given: "A", timeSec: null }, NOW);
    expect(out).toMatchObject({ ok: true, result: { correct: false, correctAnswer: "B" } });
    expect(db.state.writes[0].updateOne.update.$setOnInsert).toMatchObject({ correct: false, timeSec: null });
  });

  it("numbers the next re-try after the ones already in the log", async () => {
    db.state.log = [
      entry({ at: new Date(NOW.getTime() - 5 * DAY) }),
      entry({ key: `review:${QID}:1`, source: "review", at: new Date(NOW.getTime() - 1 * DAY) }),
    ];
    await gradeReview(UID, { qid: QID, given: "B", timeSec: 30 }, NOW);
    expect(db.state.writes[0].updateOne.update.$setOnInsert.key).toBe(`review:${QID}:2`);
  });

  it("rejects a question that is not due yet, and logs nothing", async () => {
    db.state.log = [entry({ at: NOW })];
    expect(await gradeReview(UID, { qid: QID, given: "B", timeSec: 30 }, NOW)).toEqual({ ok: false, reason: REVIEW_REJECTION.notDue });
    expect(db.state.writes).toEqual([]);
  });

  it("rejects a question the student never got wrong", async () => {
    db.state.log = [entry({ correct: true })];
    expect(await gradeReview(UID, { qid: QID, given: "B", timeSec: 30 }, NOW)).toEqual({ ok: false, reason: REVIEW_REJECTION.notDue });
    expect(db.state.writes).toEqual([]);
  });

  it("rejects a qid that is not one of this student's cards", async () => {
    const other = `${RC_ID.toString()}#2`;
    expect(await gradeReview(UID, { qid: other, given: "C", timeSec: 30 }, NOW)).toEqual({ ok: false, reason: REVIEW_REJECTION.notDue });
    expect(db.state.writes).toEqual([]);
  });

  it("rejects a re-try once today's is logged: the card has moved on", async () => {
    db.state.log = [entry({}), entry({ key: `review:${QID}:1`, source: "review", correct: true, at: NOW })];
    expect(await gradeReview(UID, { qid: QID, given: "B", timeSec: 30 }, NOW)).toEqual({ ok: false, reason: REVIEW_REJECTION.notDue });
  });

  it("refuses to grade when the question was re-imported under another id", async () => {
    db.state.rcDoc = { ...RC_DOC, _id: new ObjectId("65a000000000000000000002") };
    expect(await gradeReview(UID, { qid: QID, given: "B", timeSec: 30 }, NOW)).toEqual({ ok: false, reason: REVIEW_REJECTION.unavailable });
    expect(db.state.writes).toEqual([]);
  });
});

describe("parseReviewGradeRequest", () => {
  it("keeps a well-formed request, trimming the answer and rounding the time", () => {
    expect(parseReviewGradeRequest({ qid: QID, given: " B ", timeSec: 41.6 })).toEqual({ qid: QID, given: "B", timeSec: 42 });
  });

  it("forgets a time that cannot be a solve time", () => {
    expect(parseReviewGradeRequest({ qid: QID, given: "B", timeSec: 0 })?.timeSec).toBeNull();
    expect(parseReviewGradeRequest({ qid: QID, given: "B", timeSec: 7200 })?.timeSec).toBeNull();
    expect(parseReviewGradeRequest({ qid: QID, given: "B" })?.timeSec).toBeNull();
  });

  it("rejects a missing or malformed qid or answer", () => {
    expect(parseReviewGradeRequest(null)).toBeNull();
    expect(parseReviewGradeRequest({ given: "B" })).toBeNull();
    expect(parseReviewGradeRequest({ qid: "x".repeat(41), given: "B" })).toBeNull();
    expect(parseReviewGradeRequest({ qid: QID, given: "" })).toBeNull();
    expect(parseReviewGradeRequest({ qid: QID, given: 2 })).toBeNull();
    expect(parseReviewGradeRequest({ qid: QID, given: "—" })).toBeNull();
  });
});
