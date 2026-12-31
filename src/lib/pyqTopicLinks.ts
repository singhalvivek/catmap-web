// pyqTopicLinks — from a syllabus node to its past-paper topic, and from a past-paper topic to its practice chapter
import { PYQ_TOPIC_PRACTICE_CHAPTER, getPyqTopic, type PyqTopic } from "@/constants/pyqTopics";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { PYQ_TOPIC_NODE } from "@/constants/topicWeightage";
import { practiceChapterHref } from "@/app/cat-prep/components/practice/practiceHref";

export type StudyLink = { href: string; label: string };

/** The past-paper topic whose tags line up with a syllabus node, where PYQ_TOPIC_NODE maps one. */
export function pyqTopicForNode(nodeId: number): PyqTopic | undefined {
  const slug = Object.entries(PYQ_TOPIC_NODE).find(([, id]) => id === nodeId)?.[0];
  return slug === undefined ? undefined : getPyqTopic(slug);
}

/** The practice chapter for the same skill as a past-paper topic, where one is mapped and exists. */
export function pyqTopicPracticeLink(topicSlug: string): StudyLink | undefined {
  const mapped = PYQ_TOPIC_PRACTICE_CHAPTER[topicSlug];
  if (!mapped) return undefined;
  const chapter = PRACTICE_SUBJECTS.find((s) => s.section === mapped.section)
    ?.topics.find((t) => t.slug === mapped.topicSlug)
    ?.chapters.find((c) => c.slug === mapped.chapterSlug);
  if (!chapter) return undefined;
  return {
    href: practiceChapterHref(mapped.section, mapped.topicSlug, mapped.chapterSlug),
    label: `${chapter.name} practice questions`,
  };
}
