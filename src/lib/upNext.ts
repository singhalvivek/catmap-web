// upNext — pure: the ordered list of what to do next, each one tap from the exact question to start on
//
// No daily budget: the student works down the list for as long as they have. First, whatever they left
// unfinished; then one reading passage (reading needs a steady habit); then the Focus topics, the least
// recently practised first. In the last weeks before CAT, the next mock leads.
import type { GoalPlan, LearnerState, TopicPlan, UpNextItem } from "@/app/cat-prep/models/learner";
import { DRILL_QUESTIONS } from "@/constants/plan";
import { dateIST, daysBetween } from "./dateIST";
import {
  dilrPracticeHref,
  dilrStorageKey,
  learnerTopicPyqHref,
  parsePracticeSetKey,
  practiceSetHref,
  practiceSetTopic,
  rcPracticeHref,
  rcStorageKey,
  topicPracticeChapters,
} from "./learnerTopicMap";

export type PracticeCoverage = {
  /** Question numbers answered, by player storage key. */
  answeredBySet: Record<string, number[]>;
  /** Practice content that exists: RC passage numbers and DILR set numbers by chapter slug. */
  rcNumbers: number[];
  dilrSetsByChapter: Record<string, number[]>;
  /** Question numbers with no answer key, by storage key: never logged, so never "answered". */
  keylessBySet: Record<string, number[]>;
  /** The practice set the student answered in most recently, if any. */
  lastSetKey: string | null;
};

export type UpNextInputs = {
  goal: GoalPlan;
  learner: LearnerState;
  coverage: PracticeCoverage;
  today: string;
  pyqYears: number[];
  /** A past paper the student has not seen, for the next mock. */
  mockHref: string | null;
  /** Days since the student's latest full mock, or null if none. */
  daysSinceMock: number | null;
};

const MAX_ITEMS = 5;
const FOCUS_ITEMS = 3;
const RC_TOPIC = "reading-comprehension";
/** In the mock phase, a mock leads the list once the last one is this old. */
const MOCK_EVERY_DAYS = 4;
/** A topic practised this many days ago or more counts as the stalest. */
const STALE_DAYS = 7;

const firstUnanswered = (answered: number[] | undefined, keyless: number[] | undefined, count: number) => {
  const done = new Set([...(answered ?? []), ...(keyless ?? [])]);
  for (let q = 1; q <= count; q++) if (!done.has(q)) return q;
  return null;
};

const firstUntouched = (numbers: number[], key: (n: number) => string, coverage: PracticeCoverage) =>
  numbers.find((n) => (coverage.answeredBySet[key(n)]?.length ?? 0) === 0) ?? null;

/** The chapter the student was last in, if questions are left in it. RC passages and DILR sets are one sitting each. */
function continueItem(inputs: UpNextInputs): UpNextItem | null {
  const { coverage } = inputs;
  const setKey = coverage.lastSetKey;
  if (!setKey) return null;
  const set = parsePracticeSetKey(setKey);
  if (!set || (set.kind !== "quant" && set.kind !== "varc")) return null;
  const topicKey = practiceSetTopic(set);
  const chapter = topicPracticeChapters(topicKey ?? "").find((c) => c.kind === "single" && c.storageKey === setKey);
  if (!chapter || chapter.kind !== "single") return null;
  const q = firstUnanswered(coverage.answeredBySet[setKey], coverage.keylessBySet[setKey], chapter.questionCount);
  if (q === null) return null;
  const left = chapter.questionCount - (coverage.answeredBySet[setKey]?.length ?? 0);
  return {
    kind: "continue",
    topicKey,
    title: `Continue ${set.chapterName} · ${left} questions left`,
    why: `Where you left off: question ${q} of ${chapter.questionCount}.`,
    href: practiceSetHref(setKey, q) ?? chapter.href,
  };
}

function rcItem(inputs: UpNextInputs): UpNextItem | null {
  const n = firstUntouched(inputs.coverage.rcNumbers, rcStorageKey, inputs.coverage);
  if (n === null) return null;
  return {
    kind: "rc",
    topicKey: RC_TOPIC,
    title: "Reading Comprehension · one passage",
    why: "Keep one passage going: reading improves with a steady habit.",
    href: rcPracticeHref(n),
  };
}

/** Where to practise a topic next: its first unanswered question, its next DILR set, or its past-paper questions. */
export function topicPracticeHref(topic: TopicPlan, inputs: Pick<UpNextInputs, "coverage" | "pyqYears">): string | null {
  return topicItem(topic, { ...inputs, learner: EMPTY_LEARNER })?.href ?? null;
}

const EMPTY_LEARNER: LearnerState = {
  topics: {},
  sections: { VARC: { section: "VARC", theta: 0, answered: 0, correct: 0 }, DILR: { section: "DILR", theta: 0, answered: 0, correct: 0 }, QA: { section: "QA", theta: 0, answered: 0, correct: 0 } },
  mistakes: [],
  habit: { activeDays14: 0, streak: 0 },
  totalAnswered: 0,
};

function topicItem(topic: TopicPlan, inputs: Pick<UpNextInputs, "coverage" | "pyqYears" | "learner">): UpNextItem | null {
  const { coverage, learner } = inputs;
  const state = learner.topics[topic.key];
  const record = state && state.recentAnswered > 0 ? ` So far on this topic: ${state.recentCorrect} of your last ${state.recentAnswered} right.` : "";
  const why = `Worth about ${topic.gain} more marks in a CAT paper.${record}`;

  for (const chapter of topicPracticeChapters(topic.key)) {
    if (chapter.kind === "single") {
      const q = firstUnanswered(coverage.answeredBySet[chapter.storageKey], coverage.keylessBySet[chapter.storageKey], chapter.questionCount);
      if (q === null) continue;
      return { kind: "drill", topicKey: topic.key, title: `${topic.name} · ${DRILL_QUESTIONS} questions`, why, href: `${chapter.href}?q=${q}` };
    }
    if (chapter.kind === "dilr") {
      const sets = coverage.dilrSetsByChapter[chapter.chapterSlug] ?? [];
      const n = firstUntouched(sets, (s) => dilrStorageKey(chapter.chapterSlug, s), coverage);
      if (n === null) continue;
      return { kind: "dilr", topicKey: topic.key, title: `${topic.name} · one set`, why, href: dilrPracticeHref(chapter.chapterSlug, n) };
    }
  }

  const href = learnerTopicPyqHref(topic.key, inputs.pyqYears);
  if (!href) return null;
  const isSet = topic.section === "DILR";
  return { kind: isSet ? "dilr" : "drill", topicKey: topic.key, title: isSet ? `${topic.name} · one past-paper set` : `${topic.name} · ${DRILL_QUESTIONS} past-paper questions`, why, href };
}

/** Least recently practised first, then best value; a topic never practised counts as the stalest. */
function focusOrder(topics: TopicPlan[], learner: LearnerState, today: string): TopicPlan[] {
  const staleness = (t: TopicPlan) => {
    const last = learner.topics[t.key]?.lastAt;
    return Math.min(STALE_DAYS, last ? daysBetween(dateIST(new Date(last)), today) : STALE_DAYS);
  };
  const value = (t: TopicPlan) => (t.hours > 0 ? t.gain / t.hours : 0);
  return [...topics].sort((a, b) => staleness(b) - staleness(a) || value(b) - value(a));
}

export function buildUpNext(inputs: UpNextInputs): UpNextItem[] {
  const { goal, learner, today, mockHref, daysSinceMock } = inputs;
  const items: UpNextItem[] = [];

  if (goal.phase === "mock" && mockHref && (daysSinceMock === null || daysSinceMock >= MOCK_EVERY_DAYS)) {
    items.push({ kind: "mock", topicKey: null, title: "Next mock · a past CAT paper you have not seen", why: "The last weeks are for full mocks.", href: mockHref });
  }

  const cont = continueItem(inputs);
  if (cont) items.push(cont);

  const rc = rcItem(inputs);
  if (rc) items.push(rc);

  const open = goal.topics.filter((t) => t.key !== RC_TOPIC && t.key !== cont?.topicKey && t.decision !== "done" && t.decision !== "skip");
  const focus = open.filter((t) => t.decision === "must");
  let added = 0;
  for (const topic of focusOrder(focus.length > 0 ? focus : open, learner, today)) {
    if (added >= FOCUS_ITEMS) break;
    const item = topicItem(topic, inputs);
    if (!item) continue;
    items.push(item);
    added += 1;
  }

  return items.slice(0, MAX_ITEMS);
}
