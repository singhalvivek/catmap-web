// dailyChallenge — types for daily challenge tests and saved results
import type { RuleLink } from "./revision";

export type QuestionType = "mcq" | "tita";

export type VisitStatus =
  | "not_visited"
  | "visited"
  | "answered"
  | "marked_for_review";

export type QuestionOption = {
  index: number;
  text: string | null;
  imageUrls: string[];
};

export type Comprehension = {
  text: string;
  imageUrls: string[];
  // Inline position per image: paragraphs preceding image i. Optional — absent on
  // docs not yet backfilled, in which case images render appended at the end.
  imagePositions?: number[];
};

export type Explanation = {
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  /** Revision-note rules for a past-paper question with notes ("Concept behind"); absent or empty otherwise. */
  concepts?: RuleLink[];
};

export type Question = {
  questionId: string;
  order: number;
  type: QuestionType;
  text: string;
  imageUrls: string[];
  imagePositions?: number[];
  options: QuestionOption[] | null;
  timeLimitSeconds: number | null;
  comprehension: Comprehension | null;
  // Only populated on review-only fetches, after the attempt is graded — never
  // present on the live-test fetch path (would leak the answer mid-attempt).
  explanation?: Explanation | null;
};

export type TestSection = {
  name: string;
  /** This section's own clock; unused when the test sets `totalTimeLimitSeconds`. */
  timeLimitSeconds: number;
  questions: Question[];
};

export type DailyTest = {
  testId: string;
  // The past papers a picked day came from, e.g. "CAT 2004"; null for a hand-set quiz.
  source?: string | null;
  sections: TestSection[];
  /**
   * One clock for the whole test in place of a clock per section, and any section can be opened
   * while it runs (XAT's Part 1). Absent for a test timed section by section, in order (CAT).
   */
  totalTimeLimitSeconds?: number;
};

export type QuestionResponse = {
  type: QuestionType;
  given: number | null; // option index for MCQ, number for TITA, null = unattempted
  correct: boolean;
  marks: number;
  correctAnswer: number | null; // revealed server-side after submission
  timeSpentSeconds: number;
};

export type SectionResult = {
  name: string;
  score: number;
  totalMarks: number;
  responses: Record<string, QuestionResponse>;
};

export type DailyChallengeDraft = {
  testId: string;
  sectionIndex: number;
  questionIndex: number;
  /** The running clock: the section's, or the whole test's under `totalTimeLimitSeconds`. */
  sectionTimeLeft: number;
  responses: Record<string, number | null>;
  visitStatus: Record<string, VisitStatus>;
};

/** XAT's deduction for unanswered questions beyond a free allowance, counted across the whole paper. */
export type UnansweredPenalty = {
  unanswered: number;
  free: number;
  /** Zero or negative; already included in the result's `score`, not in any section's. */
  marks: number;
};

export type DailyChallengeResult = {
  testId: string;
  score: number;
  totalMarks: number;
  totalTimeSeconds: number;
  completedAt: Date;
  sections: SectionResult[];
  /** Only on a paper whose marking charges for unanswered questions (XAT). */
  unansweredPenalty?: UnansweredPenalty;
};

// Wire-format version used in API responses and localStorage; completedAt is an ISO string
export type SerializedDailyChallengeResult = Omit<DailyChallengeResult, "completedAt"> & {
  completedAt: string;
};
