// topicLessons — pure: a plan topic's learn steps, its lesson page (with how many video lessons it has) and, where lessons are thin, a worked example
import videoSeries from "@/app/cat-prep/videoSeries.json";
import { syllabusNodeHref } from "@/app/cat-prep/lib/nodeMetadata";
import { TOPIC_LESSON_NODES } from "@/constants/learnerLessons";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { planExampleHref } from "@/constants/routes";
import type { LearnStepLink } from "@/app/cat-prep/models/learner";

export type LearnStep = LearnStepLink;

const VIDEOS_BY_NODE = new Map<number, number>(videoSeries.series.map((s) => [s.id, s.items.length]));

/**
 * The lesson page first, then a worked example for DILR and VARC topics (their lessons are a few videos, so seeing one
 * real question solved carries most of the teaching) or for a topic with no lesson page. Empty: nothing to learn from.
 */
export function learnSteps(topicKey: string): LearnStep[] {
  const topic = getLearnerTopic(topicKey);
  if (!topic) return [];
  const nodes = TOPIC_LESSON_NODES[topicKey] ?? [];
  const lessonHref = nodes.length > 0 ? syllabusNodeHref(nodes[0]) : undefined;
  const steps: LearnStep[] = [];
  if (lessonHref) {
    const videos = nodes.reduce((sum, id) => sum + (VIDEOS_BY_NODE.get(id) ?? 0), 0);
    steps.push({ title: videos > 0 ? `Learn ${topic.name} · ${videos} short video lessons` : `Learn ${topic.name} · lessons and notes`, href: lessonHref });
  }
  if (topic.section !== "QA" || !lessonHref) steps.push({ title: `${topic.name} · a worked example`, href: planExampleHref(topicKey) });
  return steps;
}

/** The topic's lesson page alone, for a "revise this topic" link. */
export function lessonHref(topicKey: string): string | null {
  return learnSteps(topicKey)[0]?.href ?? null;
}
