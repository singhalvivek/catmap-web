// topicLessons — pure: a plan topic's learn steps, its lesson page (with how many video lessons that page has) and, where lessons are thin, a worked example
import videoSeries from "@/app/cat-prep/videoSeries.json";
import { findNodeById, syllabusNodeHref } from "@/app/cat-prep/lib/nodeMetadata";
import { TOPIC_LESSON_NODES } from "@/constants/learnerLessons";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { planExampleHref } from "@/constants/routes";
import type { LearnStepLink } from "@/app/cat-prep/models/learner";

const VIDEOS_BY_NODE = new Map<number, number>(videoSeries.series.map((s) => [s.id, s.items.length]));

/** The topic's own lesson page, or null when it has none: what a "revise this topic" link opens. */
export function lessonHref(topicKey: string): string | null {
  const first = TOPIC_LESSON_NODES[topicKey]?.[0];
  return (first !== undefined && syllabusNodeHref(first)) || null;
}

/**
 * The lesson page first, then a worked example for DILR and VARC topics (their lessons are a few videos, so seeing one
 * real question solved carries most of the teaching) or for a topic with no lesson page, when it has one
 * (`hasExample`: an explained question in a paper the plan's tests don't use). Empty: nothing to learn from.
 */
export function learnSteps(topicKey: string, hasExample: boolean): LearnStepLink[] {
  const topic = getLearnerTopic(topicKey);
  if (!topic) return [];
  const page = lessonHref(topicKey);
  const steps: LearnStepLink[] = [];
  if (page) {
    // Only the page the step opens: the topic's other pages have their own videos.
    const node = TOPIC_LESSON_NODES[topicKey][0];
    const videos = VIDEOS_BY_NODE.get(node) ?? 0;
    // The syllabus may call the page something else (Sentence Placement is taught under Para Completion): name it.
    const pageName = findNodeById(node)?.title;
    const where = pageName && pageName.toLowerCase() !== topic.name.toLowerCase() ? ` (${pageName})` : "";
    steps.push({ title: videos > 0 ? `Learn ${topic.name}${where} · ${videos} short video lessons` : `Learn ${topic.name}${where} · lessons and notes`, href: page });
  }
  if (hasExample && (topic.section !== "QA" || !page)) steps.push({ title: `${topic.name} · a worked example`, href: planExampleHref(topicKey) });
  return steps;
}
