// workedExample — pure choice of the one past-paper item a plan topic's worked example shows: a whole set or passage, or a few single questions
import type { PyqQuestionPlace } from "@/app/cat-prep/models/pyq";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import { pyqQuestionTopic } from "./learnerTopicMap";

/** How many single questions a worked example shows when the topic's questions stand alone. */
export const WORKED_EXAMPLE_SINGLES = 3;

const PAPER_RANK = new Map(PYQ_PAPERS.map((p, i) => [p.slug, i]));

const byPaperThenNumber = (a: PyqQuestionPlace, b: PyqQuestionPlace) =>
  (PAPER_RANK.get(a.paperSlug) ?? Infinity) - (PAPER_RANK.get(b.paperSlug) ?? Infinity) || a.questionNumber - b.questionNumber;

/**
 * The questions of a topic's worked example, in reading order; empty when the topic has no explained question.
 * Taken only from papers outside `avoidYears` (the years the plan's own tests come from, so they are not spoiled),
 * newest first; none when the topic has nothing older. The same for every student: the
 * first explained question on the topic decides. On a passage or DILR set, the example is the whole set; on a
 * single question, it is the first few single questions.
 */
export function pickWorkedExample(
  places: PyqQuestionPlace[],
  topicKey: string,
  avoidYears: readonly number[]
): PyqQuestionPlace[] {
  const inOrder = places.filter((p) => PAPER_RANK.has(p.paperSlug)).sort(byPaperThenNumber);
  const onTopic = inOrder.filter((p) => p.explained && pyqQuestionTopic(p) === topicKey);
  const pool = onTopic.filter((p) => !avoidYears.includes(p.examYear));
  const first = pool[0];
  if (!first) return [];
  if (first.comprehensionId) {
    return inOrder.filter((p) => p.paperSlug === first.paperSlug && p.comprehensionId === first.comprehensionId);
  }
  return pool.filter((p) => !p.comprehensionId).slice(0, WORKED_EXAMPLE_SINGLES);
}

/** The topics that have a worked example: an explained question on them in a paper outside `avoidYears`. */
export function topicsWithExample(places: PyqQuestionPlace[], avoidYears: readonly number[]): Set<string> {
  const topics = new Set<string>();
  for (const p of places) {
    if (!p.explained || avoidYears.includes(p.examYear) || !PAPER_RANK.has(p.paperSlug)) continue;
    const key = pyqQuestionTopic(p);
    if (key) topics.add(key);
  }
  return topics;
}
