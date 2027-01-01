// mockScoring.test — a mock marked by its paper's rules: XAT's +1/−0.25 and its year's unanswered penalty across the whole paper, CAT's scheme unchanged
import { describe, expect, it } from "vitest";
import {
  CAT_MOCK_SCHEME,
  mockMarkingNote,
  mockSchemeFor,
  mockSchemeForSlug,
  scoreMockAttempt,
  unansweredPenaltyNote,
  unansweredPenaltyOf,
  type MarkableAnswer,
  type MockScheme,
} from "../lib/mockScoring";

const xat = (year: number): MockScheme => {
  const scheme = mockSchemeFor({ exam: "XAT", examYear: year });
  if (!scheme) throw new Error(`no XAT ${year} scheme`);
  return scheme;
};

const right: MarkableAnswer = { type: "mcq", given: 2, correctAnswer: 2 };
const wrongOne: MarkableAnswer = { type: "mcq", given: 1, correctAnswer: 2 };
const blank: MarkableAnswer = { type: "mcq", given: null, correctAnswer: 2 };
const times = (n: number, a: MarkableAnswer) => Array.from({ length: n }, () => a);

describe("XAT schemes", () => {
  it("reads each year's marking from XAT_RULES", () => {
    expect(xat(2017)).toEqual({ correct: 1, wrongMcq: -0.25, wrongTita: -0.25, unansweredPenalty: -0.05, freeUnanswered: 12 });
    expect(xat(2018)).toMatchObject({ unansweredPenalty: -0.05, freeUnanswered: 8 });
    for (let y = 2019; y <= 2026; y++) expect(xat(y)).toMatchObject({ unansweredPenalty: -0.1, freeUnanswered: 8 });
  });

  it("has no scheme, so no mock, for an XAT year without rules", () => {
    expect(mockSchemeFor({ exam: "XAT", examYear: 2016 })).toBeNull();
  });

  it("finds the scheme by slug, and CAT's for a slug outside the lists", () => {
    expect(mockSchemeForSlug("xat-2024-question-paper-solved")).toEqual(xat(2024));
    expect(mockSchemeForSlug("cat-2024-slot-1-question-paper-solved")).toBe(CAT_MOCK_SCHEME);
    expect(mockSchemeForSlug("no-such-paper")).toBe(CAT_MOCK_SCHEME);
  });
});

describe("scoreMockAttempt, XAT", () => {
  it("charges 2024's 10 unanswered questions −0.2: two beyond the 8 free, −0.10 each", () => {
    const s = scoreMockAttempt([...times(50, right), ...times(14, wrongOne), ...times(10, blank)], xat(2024));
    expect(s).toMatchObject({ correct: 50, wrong: 14, unanswered: 10, penalty: -0.2 });
    expect(s.score).toBe(50 - 3.5 - 0.2);
  });

  it("charges nothing within the free allowance", () => {
    const s = scoreMockAttempt([...times(60, right), ...times(8, blank)], xat(2024));
    expect(s.penalty).toBe(0);
    expect(Object.is(s.penalty, -0)).toBe(false);
    expect(s.score).toBe(60);
  });

  it("follows 2017's 12 free at −0.05 and 2018's 8 free at −0.05", () => {
    expect(scoreMockAttempt(times(15, blank), xat(2017)).penalty).toBe(-0.15);
    expect(scoreMockAttempt(times(12, blank), xat(2017)).penalty).toBe(0);
    expect(scoreMockAttempt(times(15, blank), xat(2018)).penalty).toBe(-0.35);
  });

  it("keeps the score to two decimals where −0.1 steps do not add up exactly", () => {
    const s = scoreMockAttempt([...times(3, right), ...times(11, blank)], xat(2024));
    expect(s.penalty).toBe(-0.3);
    expect(s.score).toBe(2.7);
  });

  it("scores nothing for an answer to a question with no key, and counts it answered", () => {
    const s = scoreMockAttempt([{ type: "mcq", given: 0, correctAnswer: null }], xat(2024));
    expect(s).toMatchObject({ correct: 0, wrong: 1, unanswered: 0, score: 0 });
    expect(s.marked).toEqual([{ correct: false, marks: 0 }]);
  });

  it("marks each answer in the order given", () => {
    expect(scoreMockAttempt([right, wrongOne, blank], xat(2024)).marked).toEqual([
      { correct: true, marks: 1 },
      { correct: false, marks: -0.25 },
      { correct: false, marks: 0 },
    ]);
  });

  it("records the penalty for the result, with the free allowance", () => {
    const scheme = xat(2024);
    const s = scoreMockAttempt([right, ...times(10, blank)], scheme);
    expect(unansweredPenaltyOf(s, scheme)).toEqual({ unanswered: 10, free: 8, marks: -0.2 });
  });
});

describe("scoreMockAttempt, CAT", () => {
  it("keeps +3 / −1 for an MCQ and +3 / 0 for a TITA, with free skips", () => {
    const s = scoreMockAttempt(
      [
        right,
        wrongOne,
        { type: "tita", given: 12.5, correctAnswer: 12.5 },
        { type: "tita", given: 7, correctAnswer: 12.5 },
        ...times(20, blank),
      ],
      CAT_MOCK_SCHEME
    );
    expect(s).toMatchObject({ correct: 2, wrong: 2, unanswered: 20, penalty: 0, score: 5 });
    expect(unansweredPenaltyOf(s, CAT_MOCK_SCHEME)).toBeUndefined();
  });
});

describe("marking copy", () => {
  it("explains the penalty on the result", () => {
    expect(unansweredPenaltyNote({ unanswered: 10, free: 8, marks: -0.2 })).toBe(
      "Includes −0.20 for 10 questions left unanswered, 2 beyond the 8 that are free."
    );
    expect(unansweredPenaltyNote({ unanswered: 1, free: 8, marks: 0 })).toBe(
      "No skip penalty: 1 question left unanswered, within the 8 that are free."
    );
  });

  it("states an XAT paper's marking and none for CAT", () => {
    expect(mockMarkingNote({ exam: "XAT", examYear: 2024 })).toBe(
      "Marked the XAT 2024 way: +1 for a right answer, −0.25 for a wrong one, −0.10 for each question left unanswered beyond 8 (counted across the three sections). General Knowledge is not part of the mock."
    );
    expect(mockMarkingNote({ exam: "CAT", examYear: 2024 })).toBeUndefined();
  });
});
