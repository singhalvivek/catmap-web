// review — types for the spaced re-try player: a due question with what to show for it, and the verdict on one re-try
import type { ReviewableSource } from "./learner";
import type { PyqSection } from "./pyq";

/** A block of question content. Practice singles are stored as HTML; RC, DILR and past papers as plain text with LaTeX and images. */
export type ReviewContent = {
  text: string;
  html: boolean;
  imageUrls: string[];
  imagePositions?: number[];
  /** A DILR set's diagram or a practice solution's figure, as inline SVG markup. */
  svg: string | null;
};

/** "mcq" answers with an option letter, "tita" with a typed number, "jumble" with a four-digit order such as 2413. */
export type ReviewAnswerKind = "mcq" | "tita" | "jumble";

export type ReviewOption = { key: string; content: ReviewContent };

export type ReviewItem = {
  qid: string;
  source: ReviewableSource;
  section: PyqSection;
  topicKey: string | null;
  /** The passage, DILR set or comprehension the question belongs to; null for a single question. */
  material: { label: string; content: ReviewContent } | null;
  question: ReviewContent;
  answerKind: ReviewAnswerKind;
  /** The four choices of an MCQ, or the four sentences of a jumble (keyed 1–4); null for TITA. */
  options: ReviewOption[] | null;
  /** How many times this question has been re-tried before. */
  retries: number;
  /** When the student last answered it, ISO. */
  lastAt: string;
  /** The topic's lesson page, offered after a wrong answer; null when the topic has none. */
  lessonHref: string | null;
};

export type ReviewsResponse = { count: number; items: ReviewItem[] };

export type ReviewGradeRequest = { qid: string; given: string; timeSec: number | null };

export type ReviewGradeResult = {
  correct: boolean;
  /** An option letter, a number or a jumble order, in the form the student answered. */
  correctAnswer: string;
  solution: ReviewContent | null;
};
