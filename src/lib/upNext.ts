// upNext — pure: the ordered list of what to do next, each one tap from the exact question to start on
//
// No daily budget: the student works down the list for as long as they have. A topic is learned before it is drilled:
// a new one asks "learn it first, or do you know it?", and one that went badly comes back as a revision before an
// easier set. First, re-tries that are due; then
// whatever they left unfinished; then one reading passage (reading needs a steady habit); then the Focus topics,
// the ones most in need first: weak lately, high value, long untouched, and back the day after a bad set. A drill
// opens on a run of questions pitched at the student's level. A section whose latest test is old gets a fresh
// sectional. In the last weeks before CAT, the next mock leads.
import type { GoalPlan, LearnerState, TopicLearning, TopicPlan, UpNextItem } from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { DRILL_QUESTIONS, NEGLIGIBLE_GAIN, SECTION_PACE_SECONDS } from "@/constants/plan";
import { PLAN_REVIEW_PATH } from "@/constants/routes";
import { dateIST, daysBetween } from "./dateIST";
import { logit, pCorrect, topicAbility } from "./learnerModel";
import { learnSteps } from "./topicLessons";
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
  /** Each single-question chapter's question difficulties (Rasch scale, calibrated), by storage key then question number. */
  difficultyBySet: Record<string, Record<number, number>>;
  /** The practice set the student answered in most recently, if any, the last question answered there, and how
   * many questions they answered there on that day. */
  lastSetKey: string | null;
  lastQNum: number | null;
  lastSessionAnswers: number;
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
  /** Spaced re-tries due today (see reviews.ts). */
  reviewsDue: number;
  /** A reading passage was practised today: the day's passage is done. */
  readToday: boolean;
  /** When the student learned, claimed or revised each topic. */
  learning: TopicLearning;
  /** Topics with a worked example (see workedExample.topicsWithExample). */
  exampleTopics: ReadonlySet<string>;
  /** A section whose latest timed result is old, and the sectional to take for it. */
  staleSection: { section: PyqSection; href: string } | null;
};

const MAX_ITEMS = 6;
const FOCUS_ITEMS = 3;
const RC_TOPIC = "reading-comprehension";
/** In the mock phase, a mock leads the list once the last one is this old. */
const MOCK_EVERY_DAYS = 4;
/** How much a topic's need counts by days since it was last practised: rest the same day, back the next... */
const REST_BY_DAYS = [0.35, 0.8, 1] as const;
/** ...then growing by this much a day untouched, up to REST_MAX, so every Focus topic comes round in turn. */
const REST_GROWTH_PER_DAY = 0.15;
const REST_MAX = 3;
/** A topic never practised counts as this long untouched. */
const NEVER_PRACTISED_DAYS = 10;
/** A day on a topic with at least this many answers and under half right brings it back first, for a few days. */
const BAD_SET_MIN_ANSWERS = 3;
const BAD_SET_BELOW = 0.5;
const BAD_SET_DAYS = 3;
/** Last-ten accuracy counts this much against the model's estimate in how weak a topic looks now. */
const RECENT_WEIGHT = 0.5;
/** Open a drill at a question the student gets right about this often: hard enough to learn from, not a wall. */
const TARGET_P = 0.7;
const TARGET_OFFSET = logit(TARGET_P);
/** Straight after revising a topic that went badly, the set is easier: a few right answers rebuild it. */
const REVISED_TARGET_P = 0.8;
/** Learn and revise items at most, so the list still has practice in it. */
const MAX_LEARN_ITEMS = 2;

const isOpen = (q: number, answered: number[] | undefined, keyless: number[] | undefined) => !(answered ?? []).includes(q) && !(keyless ?? []).includes(q);

const firstUnanswered = (answered: number[] | undefined, keyless: number[] | undefined, count: number) => {
  for (let q = 1; q <= count; q++) if (isOpen(q, answered, keyless)) return q;
  return null;
};

/**
 * Where to start a drill: the players step on question by question from it, so this picks the run of the next
 * DRILL_QUESTIONS open questions whose difficulties sit nearest the student's level on average (b near θ − logit(0.7)),
 * the lowest start among equals; the first unanswered question when the chapter's difficulties are unknown.
 */
export function questionAtLevel(
  theta: number,
  count: number,
  answered: number[] | undefined,
  keyless: number[] | undefined,
  difficulty: Record<number, number> | undefined,
  targetOffset: number = TARGET_OFFSET
): number | null {
  if (!difficulty) return firstUnanswered(answered, keyless, count);
  const target = theta - targetOffset;
  const open: number[] = [];
  for (let q = 1; q <= count; q++) if (isOpen(q, answered, keyless)) open.push(q);
  let best: number | null = null;
  let bestGap = Infinity;
  for (let i = 0; i < open.length; i++) {
    const run = open.slice(i, i + DRILL_QUESTIONS);
    const gap = run.reduce((sum, q) => sum + Math.abs((difficulty[q] ?? 0) - target), 0) / run.length;
    if (gap < bestGap) {
      best = open[i];
      bestGap = gap;
    }
  }
  return best;
}

const firstUntouched = (numbers: number[], key: (n: number) => string, coverage: PracticeCoverage) =>
  numbers.find((n) => (coverage.answeredBySet[key(n)]?.length ?? 0) === 0) ?? null;

function reviewItem(reviewsDue: number): UpNextItem | null {
  if (reviewsDue <= 0) return null;
  return {
    kind: "review",
    topicKey: null,
    title: reviewsDue === 1 ? "1 question to try again" : `${reviewsDue} questions to try again`,
    why: "Ones you got wrong, back after a gap: getting them right now is what makes them stick.",
    href: PLAN_REVIEW_PATH,
  };
}

/**
 * The chapter the student was last in, from the question after the last one answered, if questions are left and the
 * sitting stopped short of a drill: a finished drill is done, and the topic comes round again in its turn. RC passages
 * and DILR sets are one sitting each.
 */
function continueItem(inputs: UpNextInputs): UpNextItem | null {
  const { coverage } = inputs;
  const setKey = coverage.lastSetKey;
  if (!setKey || coverage.lastSessionAnswers >= DRILL_QUESTIONS) return null;
  const set = parsePracticeSetKey(setKey);
  if (!set || (set.kind !== "quant" && set.kind !== "varc")) return null;
  const topicKey = practiceSetTopic(set);
  const chapter = topicPracticeChapters(topicKey ?? "").find((c) => c.kind === "single" && c.storageKey === setKey);
  if (!chapter || chapter.kind !== "single") return null;
  const answered = coverage.answeredBySet[setKey];
  const keyless = coverage.keylessBySet[setKey];
  let q: number | null = null;
  for (let n = (coverage.lastQNum ?? 0) + 1; n <= chapter.questionCount && q === null; n++) if (isOpen(n, answered, keyless)) q = n;
  q ??= firstUnanswered(answered, keyless, chapter.questionCount);
  if (q === null) return null;
  const left = chapter.questionCount - (answered?.length ?? 0) - (keyless?.length ?? 0);
  return {
    kind: "continue",
    topicKey,
    title: `Continue ${set.chapterName} · ${left} questions left`,
    why: `Where you left off: question ${q} of ${chapter.questionCount}.`,
    href: practiceSetHref(setKey, q) ?? chapter.href,
    drill: { setKey, questions: Math.min(DRILL_QUESTIONS - coverage.lastSessionAnswers, left) },
  };
}

function rcItem(inputs: UpNextInputs): UpNextItem | null {
  if (inputs.readToday) return null;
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

/** The topic's last practice day, when it went badly enough to bring the topic back: from the next day, for a few days. */
function badSet(learner: LearnerState, key: string, today: string): { answered: number; correct: number; date: string } | null {
  const day = learner.topics[key]?.lastDay;
  if (!day || day.answered < BAD_SET_MIN_ANSWERS || day.correct / day.answered >= BAD_SET_BELOW) return null;
  const ago = daysBetween(day.date, today);
  return ago >= 1 && ago <= BAD_SET_DAYS ? day : null;
}

function whyFor(topic: TopicPlan, learner: LearnerState, today: string): string {
  const state = learner.topics[topic.key];
  const bad = badSet(learner, topic.key, today);
  const daysSince = bad ? daysBetween(bad.date, today) : 0;
  if (bad) {
    return `Back after a tough set: ${bad.correct} of ${bad.answered} right ${daysSince === 1 ? "yesterday" : "last time"}. A second go now is worth more than a new topic.`;
  }
  if (state?.speed === "slow") return `You get these right, but take about ${Math.round((state.medianTimeSec ?? 0) / 60)} min each. Timed practice brings that down.`;
  if (state?.speed === "careless") return "Fast, but often wrong: slow down, read every option, and check before you answer.";
  const record = state && state.recentAnswered > 0 ? ` So far: ${state.recentCorrect} of your last ${state.recentAnswered} right.` : "";
  return topic.gain >= NEGLIGIBLE_GAIN ? `Worth about ${topic.gain} more marks in a CAT paper.${record}` : `Keeps a topic you need solid.${record}`;
}

function drillTitle(topic: TopicPlan, learner: LearnerState, pastPaper: boolean): Pick<UpNextItem, "kind" | "title"> {
  const source = pastPaper ? " past-paper" : "";
  if (learner.topics[topic.key]?.speed === "slow") {
    const minutes = Math.round(SECTION_PACE_SECONDS[topic.section] / 60);
    return { kind: "timed", title: `${topic.name} · timed: ${DRILL_QUESTIONS}${source} questions, about ${minutes} min each` };
  }
  return { kind: "drill", title: `${topic.name} · ${DRILL_QUESTIONS}${source} questions` };
}

type TopicContext = Pick<UpNextInputs, "coverage" | "pyqYears" | "learner" | "today">;
type DrillOptions = { easier?: boolean };

/** Where to practise a topic next: a question at the student's level, its next DILR set, or its past-paper questions. */
export function topicPracticeHref(topic: TopicPlan, inputs: TopicContext): string | null {
  return topicItem(topic, inputs)?.href ?? null;
}

function topicItem(topic: TopicPlan, inputs: TopicContext, options: DrillOptions = {}): UpNextItem | null {
  const { coverage, learner } = inputs;
  const why = options.easier ? "Straight after revising: an easier set, so a few right answers rebuild it." : whyFor(topic, learner, inputs.today);
  const { theta } = topicAbility(learner, topic.key, topic.section);
  const targetOffset = options.easier ? logit(REVISED_TARGET_P) : TARGET_OFFSET;

  for (const chapter of topicPracticeChapters(topic.key)) {
    if (chapter.kind === "single") {
      const key = chapter.storageKey;
      const q = questionAtLevel(theta, chapter.questionCount, coverage.answeredBySet[key], coverage.keylessBySet[key], coverage.difficultyBySet[key], targetOffset);
      if (q === null) continue;
      const left = chapter.questionCount - (coverage.answeredBySet[key]?.length ?? 0) - (coverage.keylessBySet[key]?.length ?? 0);
      return {
        ...drillTitle(topic, learner, false),
        topicKey: topic.key,
        why,
        href: `${chapter.href}?q=${q}`,
        drill: { setKey: key, questions: Math.max(1, Math.min(DRILL_QUESTIONS, left)) },
      };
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
  if (topic.section === "DILR") return { kind: "dilr", topicKey: topic.key, title: `${topic.name} · one past-paper set`, why, href };
  return { ...drillTitle(topic, learner, true), topicKey: topic.key, why, href, drill: { setKey: null, questions: DRILL_QUESTIONS } };
}

/**
 * Most in need first: how weak the topic looks lately (the model's chance on a medium question, blended with the
 * last ten answers), times its value per hour, times how rested it is. A bad set brings a topic back first the next
 * day; the same day it rests, so a student is not sent straight back into what just went wrong.
 */
export function focusOrder(topics: TopicPlan[], learner: LearnerState, today: string): TopicPlan[] {
  const need = (t: TopicPlan) => {
    const state = learner.topics[t.key];
    const days = Math.max(0, state?.lastAt ? daysBetween(dateIST(new Date(state.lastAt)), today) : NEVER_PRACTISED_DAYS);
    const settled = REST_BY_DAYS.length - 1;
    const rest = days < settled ? REST_BY_DAYS[days] : Math.min(REST_MAX, REST_BY_DAYS[settled] + (days - settled) * REST_GROWTH_PER_DAY);
    const model = pCorrect(topicAbility(learner, t.key, t.section).theta);
    const recent = state && state.recentAnswered > 0 ? state.recentCorrect / state.recentAnswered : model;
    const weakness = 1 - (RECENT_WEIGHT * recent + (1 - RECENT_WEIGHT) * model);
    const value = t.hours > 0 ? t.gain / t.hours : 0;
    const comeback = badSet(learner, t.key, today) ? 1 : 0;
    return { comeback, score: rest * weakness * value };
  };
  return topics
    .map((t) => ({ t, ...need(t) }))
    .sort((a, b) => b.comeback - a.comeback || b.score - a.score)
    .map((x) => x.t);
}

/**
 * What a Focus topic needs next. A topic never practised, with lessons and no record, asks to be learned first. One that
 * went badly and was not revised since comes back as a revision. Just revised: an easier set. Otherwise a drill.
 */
function nextForTopic(topic: TopicPlan, inputs: UpNextInputs): UpNextItem | null {
  const record = inputs.learning[topic.key] ?? {};
  const bad = badSet(inputs.learner, topic.key, inputs.today);
  // Revised after the topic's last answer: a revision earlier the same day as a later bad set does not count.
  const lastAt = inputs.learner.topics[topic.key]?.lastAt;
  const revisedSinceBad = bad !== null && record.revised !== undefined && lastAt != null && record.revised > lastAt;
  const steps = learnSteps(topic.key, inputs.exampleTopics.has(topic.key));
  if (bad && !revisedSinceBad && steps.length > 0) {
    return {
      kind: "revise",
      topicKey: topic.key,
      title: `Revise ${topic.name} · the concept, then an easier set`,
      why: `${bad.correct} of ${bad.answered} right ${daysBetween(bad.date, inputs.today) === 1 ? "yesterday" : "last time"}. A quick look at the concept first makes the next set count.`,
      href: steps[0].href,
      learn: { topicKey: topic.key, mode: "revised", steps, then: topicItem(topic, inputs, { easier: true }) },
    };
  }
  const untouched = (inputs.learner.topics[topic.key]?.answered ?? 0) === 0;
  // In the mock weeks there is no time to start a topic from its lessons.
  if (untouched && steps.length > 0 && !record.learned && !record.known && inputs.goal.phase !== "mock") {
    return {
      kind: "learn",
      topicKey: topic.key,
      title: `${topic.name} · new to you?`,
      why: "Learn it first with short lessons, or if you know it already, go straight to practice.",
      href: steps[0].href,
      learn: { topicKey: topic.key, mode: "learned", steps, then: topicItem(topic, inputs) },
    };
  }
  return topicItem(topic, inputs, { easier: revisedSinceBad });
}

export function buildUpNext(inputs: UpNextInputs): UpNextItem[] {
  const { goal, learner, today, mockHref, daysSinceMock } = inputs;
  const items: UpNextItem[] = [];

  if (goal.phase === "mock" && mockHref && (daysSinceMock === null || daysSinceMock >= MOCK_EVERY_DAYS)) {
    items.push({ kind: "mock", topicKey: null, title: "Next mock · a past CAT paper you have not seen", why: "The last weeks are for full mocks.", href: mockHref });
  }

  const review = reviewItem(inputs.reviewsDue);
  if (review) items.push(review);

  if (inputs.staleSection && goal.phase !== "mock") {
    const { section, href } = inputs.staleSection;
    items.push({
      kind: "sectional",
      topicKey: null,
      title: `${section} sectional · 40 minutes`,
      why: `Your last ${section} test is a while back. A fresh one shows how far your practice has taken you.`,
      href,
    });
  }

  const cont = continueItem(inputs);
  if (cont) items.push(cont);

  const rc = rcItem(inputs);
  if (rc) items.push(rc);

  const open = goal.topics.filter((t) => t.key !== RC_TOPIC && t.key !== cont?.topicKey && t.decision !== "done" && t.decision !== "skip");
  const focus = open.filter((t) => t.decision === "must");
  let added = 0;
  let learning = 0;
  for (const topic of focusOrder(focus.length > 0 ? focus : open, learner, today)) {
    if (added >= FOCUS_ITEMS) break;
    let item = nextForTopic(topic, inputs);
    // Past the cap: a revision falls back to the topic's easier drill; a new topic waits its turn to be learned, so a
    // topic is never offered first as practice and then, a moment later, as "new to you?".
    if (item?.learn) {
      if (learning < MAX_LEARN_ITEMS) learning += 1;
      else item = item.kind === "revise" ? item.learn.then : null;
    }
    // Two topics can share a chapter (Plane Geometry and Mensuration): one link is enough.
    if (!item || items.some((i) => i.href === item.href)) continue;
    items.push(item);
    added += 1;
  }

  return items.slice(0, MAX_ITEMS);
}
