// mockScoring — how a past-paper mock is marked (CAT's scheme, or the paper year's XAT rules) and the pure scoring of an attempt under it
import type { PyqExam } from "@/app/cat-prep/models/pyq";
import type { QuestionType, UnansweredPenalty } from "@/app/cat-prep/models/dailyChallenge";
import { CAT_MARKS } from "@/constants/catFormatHistory";
import { getPyqPaper, pyqExamOf } from "@/constants/pyqPapers";
import { signedMarks, xatMarkingLine, xatRulesFor } from "@/constants/xatRules";

export type MockScheme = {
  correct: number;
  wrongMcq: number;
  wrongTita: number;
  /** Deducted for each unanswered question beyond `freeUnanswered`, counted across the whole paper; 0 when skipping is free. */
  unansweredPenalty: number;
  freeUnanswered: number;
};

export const CAT_MOCK_SCHEME: MockScheme = { ...CAT_MARKS, unansweredPenalty: 0, freeUnanswered: 0 };

/** Null for an XAT year with no rules in XAT_RULES: that paper has no mock (hasPyqMock). */
export function mockSchemeFor(paper: { exam?: PyqExam; examYear: number }): MockScheme | null {
  if (pyqExamOf(paper) === "CAT") return CAT_MOCK_SCHEME;
  const rules = xatRulesFor(paper.examYear);
  if (!rules) return null;
  const { correct, wrong, unansweredPenalty, freeUnanswered } = rules.marking;
  // XAT has no TITA questions; a wrong answer costs the same whatever its type.
  return { correct, wrongMcq: wrong, wrongTita: wrong, unansweredPenalty, freeUnanswered };
}

/**
 * How an XAT paper's mock is marked, for its start, sign-in and result screens. None for CAT, whose
 * marking every mock screen already assumes.
 */
export function mockMarkingNote(paper: { exam?: PyqExam; examYear: number }): string | undefined {
  if (pyqExamOf(paper) === "CAT") return undefined;
  const rules = xatRulesFor(paper.examYear);
  if (!rules) return undefined;
  return `Marked the XAT ${paper.examYear} way: ${xatMarkingLine(rules.marking)}. General Knowledge is not part of the mock.`;
}

/** The scheme for a paper slug; CAT's for a slug outside the paper lists (the analysis sample). */
export function mockSchemeForSlug(paperSlug: string): MockScheme {
  const paper = getPyqPaper(paperSlug);
  return (paper && mockSchemeFor(paper)) ?? CAT_MOCK_SCHEME;
}

/** To two decimals: XAT's −0.1 and −0.05 steps do not add up exactly in floating point. */
export function toHundredths(n: number): number {
  return Math.round(n * 100) / 100;
}

export type MarkableAnswer = {
  type: QuestionType;
  /** Option index for an MCQ, the number typed for a TITA; null when left unanswered. */
  given: number | null;
  /** Null when the paper has no key for the question: an answer to it scores nothing either way. */
  correctAnswer: number | null;
};

export type MarkedAnswer = { correct: boolean; marks: number };

export function markAnswer(answer: MarkableAnswer, scheme: MockScheme): MarkedAnswer {
  const { type, given, correctAnswer } = answer;
  if (given === null || correctAnswer === null) return { correct: false, marks: 0 };
  const correct = type === "mcq" ? given === correctAnswer : toHundredths(given) === toHundredths(correctAnswer);
  if (correct) return { correct, marks: scheme.correct };
  return { correct, marks: type === "mcq" ? scheme.wrongMcq : scheme.wrongTita };
}

/** The paper-wide deduction for leaving `unanswered` questions blank: zero within the free allowance. */
export function unansweredPenaltyMarks(unanswered: number, scheme: MockScheme): number {
  // `+ 0` turns the -0 of a zero count times a negative penalty into 0.
  return toHundredths(Math.max(0, unanswered - scheme.freeUnanswered) * scheme.unansweredPenalty) + 0;
}

export type MockScore = {
  correct: number;
  /** Answered and not right, including an answer to a question with no key. */
  wrong: number;
  unanswered: number;
  /** Zero or negative: what the unanswered questions beyond the free allowance cost. */
  penalty: number;
  /** Every answer's marks plus the penalty, to two decimals. */
  score: number;
  /** Each answer's marking, in the order the answers were given. */
  marked: MarkedAnswer[];
};

/** Scores a whole attempt: each answer on its own, then the unanswered penalty across all of them. */
export function scoreMockAttempt(answers: MarkableAnswer[], scheme: MockScheme): MockScore {
  const marked = answers.map((a) => markAnswer(a, scheme));
  const unanswered = answers.filter((a) => a.given === null).length;
  const correct = marked.filter((m) => m.correct).length;
  const penalty = unansweredPenaltyMarks(unanswered, scheme);
  const answerMarks = marked.reduce((sum, m) => sum + m.marks, 0);
  return {
    correct,
    wrong: answers.length - unanswered - correct,
    unanswered,
    penalty,
    score: toHundredths(answerMarks + penalty),
    marked,
  };
}

/** The result's record of the penalty, only for a scheme that charges for unanswered questions. */
export function unansweredPenaltyOf(score: MockScore, scheme: MockScheme): UnansweredPenalty | undefined {
  if (scheme.unansweredPenalty === 0) return undefined;
  return { unanswered: score.unanswered, free: scheme.freeUnanswered, marks: score.penalty };
}

const questions = (n: number) => `${n} question${n === 1 ? "" : "s"}`;

/** "Includes −0.20 for 10 questions left unanswered, 2 beyond the 8 that are free." */
export function unansweredPenaltyNote({ unanswered, free, marks }: UnansweredPenalty): string {
  if (marks === 0) {
    return `No skip penalty: ${questions(unanswered)} left unanswered, within the ${free} that are free.`;
  }
  return `Includes ${signedMarks(marks)} for ${questions(unanswered)} left unanswered, ${unanswered - free} beyond the ${free} that are free.`;
}
