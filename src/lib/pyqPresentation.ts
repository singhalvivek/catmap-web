// pyqPresentation — pure display helpers shared by the PYQ browse player and the server-rendered paper
import type { PyqComprehension, PyqQuestionType, PyqSection, PyqSolvedQuestion } from "@/app/cat-prep/models/pyq";
import { PYQ_QUESTION_ANCHOR_PREFIX } from "@/constants/routes";

type Groupable = { questionNumber: number; comprehension: PyqComprehension | null };

export type PyqComprehensionGroup<Q extends Groupable> = {
  comprehensionId: string | null;
  comprehensionText: string | null;
  comprehensionImages: string[];
  comprehensionImagePositions?: number[];
  questions: Q[];
};

// Consecutive questions sharing one comprehension become a single group, so a passage
// renders once above the questions that use it. Standalone questions are groups of one.
export function buildComprehensionGroups<Q extends Groupable>(
  questions: Q[]
): PyqComprehensionGroup<Q>[] {
  const groups: PyqComprehensionGroup<Q>[] = [];
  for (const q of questions) {
    const last = groups[groups.length - 1];
    if (q.comprehension && last && last.comprehensionId === q.comprehension.id) {
      last.questions.push(q);
    } else {
      groups.push({
        comprehensionId: q.comprehension?.id ?? null,
        comprehensionText: q.comprehension?.text ?? null,
        comprehensionImages: q.comprehension?.imageUrls ?? [],
        comprehensionImagePositions: q.comprehension?.imagePositions,
        questions: [q],
      });
    }
  }
  return groups;
}

// The player navigates one question at a time, so it needs to look a group up by the
// question it is currently showing rather than iterate groups in order.
export function indexGroupsByQuestionNumber<Q extends Groupable>(
  groups: PyqComprehensionGroup<Q>[]
): Map<number, PyqComprehensionGroup<Q>> {
  const byQuestionNumber = new Map<number, PyqComprehensionGroup<Q>>();
  for (const group of groups) {
    for (const q of group.questions) byQuestionNumber.set(q.questionNumber, group);
  }
  return byQuestionNumber;
}

export function letterFromIndex(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The key as the reader shows it: an option letter, or the TITA answer. Null when the source has none. */
export function pyqAnswerKey(
  question: Pick<PyqSolvedQuestion, "type" | "correctOptionIndex" | "correctAnswer">
): string | null {
  if (question.type === "mcq") {
    return question.correctOptionIndex != null ? letterFromIndex(question.correctOptionIndex) : null;
  }
  return question.correctAnswer;
}

/** Whether a question has a worked explanation to show, in words or as a figure. */
export function hasExplanation(question: Pick<PyqSolvedQuestion, "explanation">): boolean {
  return Boolean(question.explanation.text) || question.explanation.imageUrls.length > 0;
}

/**
 * Whether a page of questions can promise worked explanations. XAT's answer keys arrived
 * before its explanations, so until they land its pages promise only the key.
 */
export function anyExplained(questions: Pick<PyqSolvedQuestion, "explanation">[]): boolean {
  return questions.some(hasExplanation);
}

/** How many of the questions are multiple choice and how many type-in-the-answer. */
export function countQuestionTypes(questions: { type: PyqQuestionType }[]): Record<PyqQuestionType, number> {
  const counts: Record<PyqQuestionType, number> = { mcq: 0, tita: 0 };
  for (const q of questions) counts[q.type]++;
  return counts;
}

/** A question's anchor id, `q-qa-12`: the paper page renders it and revision chips link to it. */
export function pyqQuestionAnchorId(
  section: PyqSection,
  questionNumber: number,
  prefix: string = PYQ_QUESTION_ANCHOR_PREFIX
): string {
  return `${prefix}-${section.toLowerCase()}-${questionNumber}`;
}
