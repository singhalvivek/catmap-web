// subtopicStudy — for the lesson reader: how often CAT asked a node in the weightage window, and its practice and past-paper pages
import type { Node } from "../models/node";
import { NODE_WEIGHTAGE, WEIGHTAGE_YEARS } from "@/constants/topicWeightage";
import { pyqTopicPageName } from "@/constants/pyqTopics";
import { pyqTopicPagePath } from "@/constants/routes";
import { pyqTopicForNode, pyqTopicPracticeLink, type StudyLink } from "@/lib/pyqTopicLinks";

export type SubtopicStudy = {
  recent: { label: string; questions: number; from: number; to: number } | null;
  pyq: StudyLink | null;
  practice: StudyLink | null;
};

/**
 * A node with no past-paper topic of its own (Exponents, say) falls back to its topic's, so the reader
 * can still point at the real questions; its practice link stays empty rather than guess a chapter.
 */
export function subtopicStudy(node: Node, parent: Node | null): SubtopicStudy {
  const own = pyqTopicForNode(node.id);
  const pyqTopic = own ?? (parent ? pyqTopicForNode(parent.id) : undefined);
  const weightage = NODE_WEIGHTAGE[node.id];
  return {
    recent:
      weightage && weightage.questions > 0
        ? {
            label: weightage.label ?? node.title,
            questions: weightage.questions,
            from: WEIGHTAGE_YEARS[0],
            to: WEIGHTAGE_YEARS[WEIGHTAGE_YEARS.length - 1],
          }
        : null,
    pyq: pyqTopic
      ? {
          href: pyqTopicPagePath(pyqTopic.slug),
          label: own ? "Past-paper questions" : `${pyqTopicPageName(pyqTopic)} past-paper questions`,
        }
      : null,
    practice: own ? (pyqTopicPracticeLink(own.slug) ?? null) : null,
  };
}
