// pyq — domain types for the CAT and XAT previous-year-question papers (cracku_pyq_* collections)
import type { RuleLink } from "./revision";

export type PyqExam = "CAT" | "XAT";
export type CatSection = "VARC" | "DILR" | "QA";
/** Verbal & Logical Ability, Decision Making, Quantitative Ability & Data Interpretation: XAT's Part 1. */
export type XatSection = "VALR" | "DM" | "QADI";
export type PyqSection = CatSection | XatSection;
export type PyqQuestionType = "mcq" | "tita";

export type PyqOption = {
  index: number;
  text: string | null;
  imageUrls: string[];
};

export type PyqComprehension = {
  id: string;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
};

export type PyqQuestion = {
  id: string;
  questionNumber: number;
  section: PyqSection;
  type: PyqQuestionType;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  options: PyqOption[] | null;
  comprehension: PyqComprehension | null;
};

// Flat, per-question shape (mirrors dailyChallenge's Question.comprehension) so this
// same data can feed both the browse player (which groups consecutive same-comprehension
// questions into a split-panel block as a presentation-only concern) and the mock-test
// transform (which wants a flat list) without one having to undo the other's grouping.
export type PyqSectionQuestions = {
  name: PyqSection;
  questions: PyqQuestion[];
};

export type PyqPaper = {
  paperSlug: string;
  exam: PyqExam;
  examYear: number;
  examSlot: number | null;
  sections: PyqSectionQuestions[];
};

export type PyqExplanation = {
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  /** The revision-note rules the question leans on ("Concept behind"); absent when it has no explanation, empty when it has no link. */
  concepts?: RuleLink[];
};

// A question with its answer key attached. Only ever built for the paper reader —
// the mock test reads the answer-free PyqPaper shape, so a solution cannot reach it
// by accident.
export type PyqSolvedQuestion = PyqQuestion & {
  correctOptionIndex: number | null;
  correctAnswer: string | null;
  explanation: PyqExplanation;
};

export type PyqSolvedPaper = {
  paperSlug: string;
  exam: PyqExam;
  examYear: number;
  examSlot: number | null;
  sections: { name: PyqSection; questions: PyqSolvedQuestion[] }[];
};

// One paper's share of a topic set: only its questions on that topic, in paper order.
export type PyqTopicPaper = {
  paperSlug: string;
  exam: PyqExam;
  examYear: number;
  examSlot: number | null;
  questions: PyqSolvedQuestion[];
};

/** Topic slug → paper slug → how many of that paper's questions are on the topic. */
export type PyqTopicPaperCounts = Record<string, Record<string, number>>;

/** Topic slug → exam year → how many of that year's questions are on the topic. */
export type PyqTopicCounts = Record<string, Record<number, number>>;

export type PyqPaperSummary = {
  paperSlug: string;
  exam: PyqExam;
  examYear: number;
  examSlot: number | null;
  sectionCounts: Partial<Record<PyqSection, number>>;
};
