// goalEngine — pure: works backwards from a target percentile to the marks each section needs and the topics worth preparing for them
//
// target percentile → marks (total + section minimums) → where the student is now → topics ranked by marks
// per hour → Must / Bonus / Skip → the minutes a day that needs until the exam. Deterministic: arithmetic over the learner
// model, real past-paper topic counts and a hand table of hours; every topic carries a one-line reason.
import { estimatePercentile, fractionForPercentile } from "@/constants/catPercentiles";
import { LEARNER_TOPICS, type LearnerTopic } from "@/constants/learnerTopics";
import {
  BONUS_COUNT,
  GOOD_CONFIDENCE_ANSWERS,
  MARKS_PER_QUESTION,
  MAX_DAILY_MINUTES,
  MIN_DAILY_MINUTES,
  MIN_WEEKLY_TOPIC_HOURS,
  MINUTES_STEP,
  MIN_ANSWERS_FOR_ESTIMATE,
  MIN_HOURS_SHARE,
  MOCK_FRESH_DAYS,
  MOCK_FROM_DAYS,
  PAPER_DIFFICULTIES,
  PAPER_QUESTIONS,
  RELIABLE_P,
  SCRATCH_P,
  PRACTICE_SHIFT_CAP,
  RECENT_TESTS,
  SCORE_SWING_SHARE,
  SECTION_MIN_SHARE,
  SHARP_MOCK_DAYS,
  SHARP_TESTS_PER_SECTION,
  TARGET_STEPS,
  SHARPEN_FROM_DAYS,
  STUDY_SHARE,
  TARGET_BUFFER,
  TARGET_PERCENTILE_MIN,
} from "@/constants/plan";
import type {
  GoalCoverage,
  GoalPlan,
  LearnerState,
  PlanConfidence,
  PlanStrategy,
  PlanTime,
  SectionEvidence,
  SectionGoal,
  TopicDecision,
  TopicPlan,
} from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PLAN_STRATEGIES } from "@/app/cat-prep/models/learner";
import { dateIST, daysBetween } from "./dateIST";
import {
  PAPER_MAX_MARKS,
  countCoverage,
  countedTopics,
  coverageNeed,
  isEnough,
  sectionMaxMarks,
  type CoverageBasis,
  type CoverageNeed,
} from "./coverage";
import { MIN_ANSWERS_FOR_LEVEL, SECTIONS, levelFor, pCorrect } from "./learnerModel";

/** A topic's share of real papers: questions per paper and how many of them are MCQ (negative marking). */
export type TopicWeight = { perPaper: number; mcqShare: number };

export type GoalInputs = {
  targetPercentile: number;
  strategy: PlanStrategy;
  /** The student's own chapters, for "custom" (and to price it beside the presets). */
  pickedTopics: string[] | null;
  examDate: string;
  learner: LearnerState;
  weights: Record<string, TopicWeight>;
  /** Every recent timed result, newest first: sectionals and full mocks' sections. */
  evidence: SectionEvidence[];
  /** Each tested section's learner model as it stood just after its latest test, to measure practice since. */
  learnerAtTest: Partial<Record<PyqSection, LearnerState>>;
  today: string;
};

const logit = (p: number) => Math.log(p / (1 - p));
export const THETA_RELIABLE = logit(RELIABLE_P);
const THETA_SCRATCH = logit(SCRATCH_P);
const round1 = (n: number) => Math.round(n * 10) / 10;

export { sectionMaxMarks, PAPER_MAX_MARKS };

/**
 * Expected marks per question at ability theta, over a typical paper's spread of difficulty, for a student
 * who attempts a question only when it is worth it (+3 right, −1 wrong on MCQ, no negative on TITA).
 */
export function expectedMarksPerQuestion(theta: number, mcqShare: number): number {
  const perDifficulty = PAPER_DIFFICULTIES.map((b) => {
    const p = pCorrect(theta, b);
    return Math.max(0, MARKS_PER_QUESTION * p - (1 - p) * mcqShare);
  });
  return perDifficulty.reduce((a, b) => a + b, 0) / perDifficulty.length;
}

type Candidate = {
  topic: LearnerTopic;
  theta: number;
  /** Questions per paper, scaled so a section's topics add up to the section's questions. */
  perPaper: number;
  mcqShare: number;
  gain: number;
  hours: number;
  done: boolean;
};

function topicTheta(learner: LearnerState, topic: LearnerTopic): number {
  const t = learner.topics[topic.key];
  if (t && t.answered > 0) return t.theta;
  // An untouched topic starts from what the section says about the student.
  return learner.sections[topic.section]?.answered ? learner.sections[topic.section].theta : 0;
}

/** Marks a section is worth by practice alone: each topic's expected marks per paper at the student's ability. */
function practiceSectionMarks(cands: Candidate[], s: PyqSection): number {
  return cands.filter((c) => c.topic.section === s).reduce((sum, c) => sum + c.perPaper * expectedMarksPerQuestion(c.theta, c.mcqShare), 0);
}

function candidates(learner: LearnerState, weights: Record<string, TopicWeight>): Candidate[] {
  return SECTIONS.flatMap((section) => {
    const topics = LEARNER_TOPICS.filter((t) => t.section === section);
    const total = topics.reduce((sum, t) => sum + (weights[t.key]?.perPaper ?? 0), 0);
    const scale = total > 0 ? PAPER_QUESTIONS[section] / total : 0;
    return topics.map((topic) => {
      const theta = topicTheta(learner, topic);
      const w = weights[topic.key] ?? { perPaper: 0, mcqShare: 1 };
      const perPaper = w.perPaper * scale;
      // The section's ability stands in for an untouched topic's when estimating marks, but a topic is only
      // called done on its own answers.
      const own = learner.topics[topic.key];
      const done = theta >= THETA_RELIABLE && (own?.answered ?? 0) >= MIN_ANSWERS_FOR_LEVEL;
      const gain = done ? 0 : perPaper * (expectedMarksPerQuestion(THETA_RELIABLE, w.mcqShare) - expectedMarksPerQuestion(theta, w.mcqShare));
      const share = Math.min(1, Math.max(MIN_HOURS_SHARE, (THETA_RELIABLE - theta) / (THETA_RELIABLE - THETA_SCRATCH)));
      return { topic, theta, perPaper, mcqShare: w.mcqShare, gain, hours: done ? 0 : topic.baseHours * share, done };
    });
  });
}

const evidenceAge = (e: SectionEvidence, today: string) => daysBetween(dateIST(new Date(e.at)), today);

/** A section's recent timed results, newest first, each scaled to the current paper's marks. */
function recentScores(inputs: GoalInputs, s: PyqSection): number[] {
  return inputs.evidence
    .filter((e) => e.section === s && e.totalMarks > 0 && evidenceAge(e, inputs.today) <= MOCK_FRESH_DAYS)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, RECENT_TESTS)
    .map((e) => Math.max(0, (e.score / e.totalMarks) * sectionMaxMarks(s)));
}

/**
 * What the plan counts a section at: the average of its recent tests, less the usual test-to-test swing shrunk
 * by √tests, so a single high score is not taken as the student's level. With no test, the practice estimate.
 */
export function countedSectionMarks(scores: number[], section: PyqSection): number {
  if (scores.length === 0) return 0;
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.max(0, mean - (SCORE_SWING_SHARE * sectionMaxMarks(section)) / Math.sqrt(scores.length));
}

/**
 * Progress tracked quietly between tests: how much practice since a section's latest test has moved the
 * practice estimate. Only the change counts, so the practice model's own level never overrides a test; and it
 * is capped, so a burst of easy answers cannot claim more than a real test would show.
 */
function practiceSince(inputs: GoalInputs, cands: Candidate[], s: PyqSection): number {
  const before = inputs.learnerAtTest[s];
  if (!before) return 0;
  const cap = PRACTICE_SHIFT_CAP * sectionMaxMarks(s);
  const shift = practiceSectionMarks(cands, s) - practiceSectionMarks(candidates(before, inputs.weights), s);
  return Math.max(-cap, Math.min(cap, shift));
}

type Current = {
  bySection: Record<PyqSection, number>;
  tests: Record<PyqSection, number>;
  latest: Record<PyqSection, number | null>;
  source: GoalPlan["currentSource"];
};

function currentMarks(inputs: GoalInputs, cands: Candidate[]): Current {
  const { learner } = inputs;
  const bySection = {} as Record<PyqSection, number>;
  const tests = {} as Record<PyqSection, number>;
  const latest = {} as Record<PyqSection, number | null>;
  for (const s of SECTIONS) {
    const scores = recentScores(inputs, s);
    tests[s] = scores.length;
    latest[s] = scores[0] ?? null;
    bySection[s] = scores.length > 0 ? countedSectionMarks(scores, s) + practiceSince(inputs, cands, s) : practiceSectionMarks(cands, s);
  }
  const fromTests = SECTIONS.filter((s) => tests[s] > 0).length;
  const source = fromTests === SECTIONS.length ? "tests" : learner.totalAnswered >= MIN_ANSWERS_FOR_ESTIMATE || fromTests > 0 ? "practice" : "none";
  return { bySection, tests, latest, source };
}

/** Marks on the current paper as an estimated percentile, to one decimal. */
export const percentileOf = (marks: number) => Math.round((estimatePercentile("", marks, PAPER_MAX_MARKS).value ?? 0) * 10) / 10;

/** When the counted marks already reach the target: the percentile they stand for and the next two targets up. */
function aboveTarget(current: Current, targetMarks: number, targetPercentile: number): GoalPlan["aboveTarget"] {
  const total = SECTIONS.reduce((sum, s) => sum + current.bySection[s], 0);
  if (current.source === "none" || total < targetMarks) return null;
  const percentile = percentileOf(total);
  const higher = TARGET_STEPS.filter((p) => p > targetPercentile && p > percentile).slice(0, 2);
  return { percentile, suggestions: higher.length > 0 ? higher : TARGET_STEPS.filter((p) => p > targetPercentile).slice(0, 2) };
}

type Selection = { must: Candidate[]; minimumPicks: Set<string>; projected: Record<PyqSection, number> };

/** What a prepared question is worth on average, overall and per section, from the engine's own value function. */
function coverageBasis(cands: Candidate[]): CoverageBasis {
  const asked = cands.filter((c) => c.perPaper > 0);
  const avg = (list: Candidate[]) => {
    const q = list.reduce((sum, c) => sum + c.perPaper, 0);
    return q > 0 ? list.reduce((sum, c) => sum + c.perPaper * expectedMarksPerQuestion(THETA_RELIABLE, c.mcqShare), 0) / q : 0;
  };
  return {
    perQuestion: avg(asked),
    sectionPerQuestion: Object.fromEntries(SECTIONS.map((s) => [s, avg(asked.filter((c) => c.topic.section === s))])) as Record<PyqSection, number>,
    available: countCoverage(coverageRows(asked), new Set(asked.map((c) => c.topic.key))).total,
  };
}

const coverageRows = (cands: Candidate[]) => cands.map((c) => ({ key: c.topic.key, section: c.topic.section, perPaper: c.perPaper }));

/** Always counted and never ticked: topics already strong, and the daily reading. */
const alwaysCounted = (cands: Candidate[]) => cands.filter((c) => c.done || c.topic.daily).map((c) => c.topic.key);

/**
 * "Best chapters": the foundations first, then the best value in each section until it reaches its minimum, then the
 * best value overall until the chapters cover the need. The same rule the picker's meter applies, so the two agree.
 */
function selectByCoverage(cands: Candidate[], current: Record<PyqSection, number>, need: CoverageNeed): Selection {
  const byKey = new Map(cands.map((c) => [c.topic.key, c]));
  const rows = coverageRows(cands);
  const counted = new Set(alwaysCounted(cands));
  const must: Candidate[] = [];
  const minimumPicks = new Set<string>();
  const projected = { ...current };

  const pick = (c: Candidate, forMinimum: boolean) => {
    // A topic's unmet prerequisites come first: Profit & Loss needs Percentages.
    for (const pre of c.topic.prerequisites ?? []) {
      const p = byKey.get(pre);
      if (p && !p.done && !must.includes(p)) pick(p, forMinimum);
    }
    if (must.includes(c) || c.done) return;
    counted.add(c.topic.key);
    if (forMinimum) minimumPicks.add(c.topic.key);
    must.push(c);
    projected[c.topic.section] += c.gain;
  };

  for (const c of cands) if (c.topic.daily && !c.done) pick(c, false);
  for (const c of cands) if (c.topic.foundation && !c.done && c.perPaper > 0) pick(c, false);

  const open = cands.filter((c) => !c.done && c.gain > 0).sort((a, b) => b.gain / b.hours - a.gain / a.hours);
  if (need.ceiling) {
    for (const c of open) pick(c, false);
    return { must, minimumPicks, projected };
  }
  for (const s of SECTIONS) {
    for (const c of open.filter((x) => x.topic.section === s)) {
      if (countCoverage(rows, counted).bySection[s] >= need.minimums[s]) break;
      pick(c, true);
    }
  }
  for (const c of open) {
    if (isEnough(countCoverage(rows, counted), need)) break;
    pick(c, false);
  }
  return { must, minimumPicks, projected };
}

/** "My own chapters": what the student ticked and the prerequisites those bring; the daily reading stays in. */
function selectPicked(cands: Candidate[], current: Record<PyqSection, number>, picked: string[]): Selection {
  const byKey = new Map(cands.map((c) => [c.topic.key, c]));
  const keys = countedTopics(
    [...picked, ...cands.filter((c) => c.topic.daily).map((c) => c.topic.key)],
    (k) => byKey.get(k)?.topic.prerequisites ?? [],
    [],
    (k) => byKey.get(k)?.done ?? false
  );
  const must = cands.filter((c) => keys.has(c.topic.key) && !c.done);
  const projected = { ...current };
  for (const c of must) projected[c.topic.section] += c.gain;
  return { must, minimumPicks: new Set(), projected };
}

type Core = {
  fraction: number;
  targetMarks: number;
  minimums: Record<PyqSection, number>;
  selection: Selection;
  picked: Selection | null;
  basis: CoverageBasis;
  need: CoverageNeed;
  cands: Candidate[];
  current: ReturnType<typeof currentMarks>;
};

/** The marks the plan counts the student at, from tests, practice since them, and practice alone where untested. */
export function estimateCurrentMarks(inputs: Pick<GoalInputs, "learner" | "weights" | "evidence" | "learnerAtTest" | "today">): number {
  const full: GoalInputs = { ...inputs, targetPercentile: 0, strategy: "selective", pickedTopics: null, examDate: inputs.today };
  const current = currentMarks(full, candidates(inputs.learner, inputs.weights));
  return SECTIONS.reduce((sum, s) => sum + current.bySection[s], 0);
}

function core(inputs: GoalInputs, percentile: number): Core {
  const cands = candidates(inputs.learner, inputs.weights);
  const current = currentMarks(inputs, cands);
  const fraction = fractionForPercentile(percentile);
  const targetMarks = Math.min(PAPER_MAX_MARKS, fraction * PAPER_MAX_MARKS * (1 + TARGET_BUFFER));
  const minimums = Object.fromEntries(SECTIONS.map((s) => [s, SECTION_MIN_SHARE * fraction * sectionMaxMarks(s)])) as Record<PyqSection, number>;
  const basis = coverageBasis(cands);
  const need = coverageNeed(percentile, basis);
  const selection = selectByCoverage(cands, current.bySection, need);
  const picked = inputs.pickedTopics?.length ? selectPicked(cands, current.bySection, inputs.pickedTopics) : null;
  return { fraction, targetMarks, minimums, selection, picked, basis, need, cands, current };
}

/** "Prepare everything" means every topic recent papers actually ask; one that never comes up is still skipped. */
const everyTopic = (c: Core) => c.cands.filter((x) => !x.done && x.gain > 0);

/**
 * The Focus list. "Best chapters" is the cheapest topics that reach the target, widened with the next best until the
 * work keeps a steady weekly pace to the mock phase: a strong student's plan would otherwise be an hour a week, and
 * fundamentals would sit in Later for no reason but that the target was close.
 */
function focusList(c: Core, strategy: PlanStrategy, daysLeft: number): { list: Candidate[]; widened: Set<string> } {
  if (strategy === "everything") return { list: everyTopic(c), widened: new Set() };
  // The student's own chapters are exactly theirs: no widening.
  if (strategy === "custom") return { list: (c.picked ?? c.selection).must, widened: new Set() };
  const list = [...c.selection.must];
  const widened = new Set<string>();
  const floor = (Math.max(0, daysLeft - MOCK_FROM_DAYS) / 7) * MIN_WEEKLY_TOPIC_HOURS * STUDY_SHARE;
  let hours = list.reduce((sum, x) => sum + x.hours, 0);
  const inList = new Set(list.map((x) => x.topic.key));
  const rest = everyTopic(c).filter((x) => !inList.has(x.topic.key)).sort((a, b) => b.gain / b.hours - a.gain / a.hours);
  for (const x of rest) {
    if (hours >= floor) break;
    list.push(x);
    widened.add(x.topic.key);
    hours += x.hours;
  }
  return { list, widened };
}

const mustHours = (c: Core, strategy: PlanStrategy, daysLeft: number) =>
  focusList(c, strategy, daysLeft).list.reduce((sum, x) => sum + x.hours, 0);

const PERCENTILE_STEP = 0.5;

/** Minutes a day the hours need until the exam, after mocks and reviews take their share. */
function minutesPerDay(hours: number, daysLeft: number): number {
  if (daysLeft <= 0) return Infinity;
  return Math.max(MIN_DAILY_MINUTES, Math.ceil(((hours * 60) / (daysLeft * STUDY_SHARE)) / MINUTES_STEP) * MINUTES_STEP);
}

function planTime(inputs: GoalInputs, c: Core, strategy: PlanStrategy, daysLeft: number): PlanTime {
  const hoursNeeded = mustHours(c, strategy, daysLeft);
  const minutes = minutesPerDay(hoursNeeded, daysLeft);
  const fits = minutes <= MAX_DAILY_MINUTES;
  // Under "everything" the hours do not depend on the target, so a lower target is no option there.
  let fittingPercentile: number | null = null;
  if (!fits && strategy === "selective" && daysLeft > 0) {
    for (let p = inputs.targetPercentile - PERCENTILE_STEP; p >= TARGET_PERCENTILE_MIN; p -= PERCENTILE_STEP) {
      if (minutesPerDay(mustHours(core(inputs, p), strategy, daysLeft), daysLeft) <= MAX_DAILY_MINUTES) {
        fittingPercentile = round1(p);
        break;
      }
    }
  }
  return { hoursNeeded: round1(hoursNeeded), minutesPerDay: Number.isFinite(minutes) ? minutes : 0, fits, fittingPercentile };
}

function whyFor(c: Candidate, decision: TopicDecision, forMinimum: boolean, widened: boolean, strategy: PlanStrategy): string {
  const gain = round1(c.gain);
  const hours = Math.round(c.hours);
  const perPaper = round1(c.perPaper);
  switch (decision) {
    case "done":
      return "Already reliable. Reviews keep it that way.";
    case "must":
      if (strategy === "custom") return `You picked this: about ${perPaper} questions a paper, ~${hours} h to make it reliable.`;
      if (c.topic.foundation) return `A foundation other chapters build on: worth about ${gain} more marks in a CAT paper, ~${hours} h.`;
      if (forMinimum) return `Keeps ${c.topic.section} above its floor: worth about ${gain} more marks in a CAT paper, ~${hours} h of work.`;
      if (widened) return `Builds your base while there is time: worth about ${gain} more marks in a CAT paper, ~${hours} h.`;
      return `Worth about ${gain} more marks in a CAT paper once you are reliable at it, ~${hours} h of work.`;
    case "bonus":
      return `Next best value: +${gain} marks for ~${hours} h. Add it once your Focus topics are going well.`;
    case "skip":
      return perPaper < 0.5
        ? `Rarely asked in recent papers (${perPaper} a paper), so it waits.`
        : `Not now: more hours per mark than your Focus topics. It comes in once they are strong.`;
  }
}

/**
 * Each section's marks now, its floor and what the plan aims for. Above the floors, the aims are scaled down to add up to
 * the plan's target, so the table never promises more than the line above it says.
 */
function sectionGoals(c: Core, projected: Record<PyqSection, number>): SectionGoal[] {
  const aim = (s: PyqSection) => Math.min(sectionMaxMarks(s), Math.max(c.minimums[s], projected[s]));
  const total = SECTIONS.reduce((sum, s) => sum + aim(s), 0);
  const floors = SECTIONS.reduce((sum, s) => sum + Math.max(c.minimums[s], c.current.bySection[s]), 0);
  const scale = total > c.targetMarks && total > floors ? Math.max(0, (c.targetMarks - floors) / (total - floors)) : 1;
  return SECTIONS.map((s) => {
    const base = Math.max(c.minimums[s], c.current.bySection[s]);
    const target = total > c.targetMarks ? base + Math.max(0, aim(s) - base) * scale : aim(s);
    return {
      section: s,
      maxMarks: sectionMaxMarks(s),
      current: Math.round(c.current.bySection[s]),
      minimum: Math.round(c.minimums[s]),
      target: Math.round(Math.min(sectionMaxMarks(s), target)),
    };
  });
}

export function buildGoalPlan(inputs: GoalInputs): GoalPlan {
  const { strategy, learner, evidence, today } = inputs;
  const c = core(inputs, inputs.targetPercentile);
  const daysLeft = daysBetween(today, inputs.examDate);
  const strategyTimes = Object.fromEntries(
    PLAN_STRATEGIES.map((s) => [s, planTime(inputs, c, s, daysLeft)])
  ) as Record<PlanStrategy, PlanTime>;

  const focus = focusList(c, strategy, daysLeft);
  const mustKeys = new Set(focus.list.map((x) => x.topic.key));
  const rest = c.cands
    .filter((x) => !x.done && x.gain > 0 && !mustKeys.has(x.topic.key))
    .sort((a, b) => b.gain / b.hours - a.gain / a.hours);
  const bonusKeys = new Set(rest.slice(0, BONUS_COUNT).map((x) => x.topic.key));

  const topics: TopicPlan[] = c.cands.map((x) => {
    const decision: TopicDecision = x.done ? "done" : mustKeys.has(x.topic.key) ? "must" : bonusKeys.has(x.topic.key) ? "bonus" : "skip";
    const state = learner.topics[x.topic.key];
    return {
      key: x.topic.key,
      href: null,
      name: x.topic.name,
      section: x.topic.section,
      group: x.topic.group,
      level: levelFor(state?.theta ?? 0, state?.answered ?? 0),
      decision,
      perPaper: round1(x.perPaper),
      gain: round1(x.gain),
      hours: Math.round(x.hours),
      why: whyFor(x, decision, c.selection.minimumPicks.has(x.topic.key), focus.widened.has(x.topic.key), strategy),
    };
  });

  const projected = Object.fromEntries(
    SECTIONS.map((s) => [s, c.current.bySection[s] + focus.list.filter((x) => x.topic.section === s).reduce((sum, x) => sum + x.gain, 0)])
  ) as Record<PyqSection, number>;
  const sections: SectionGoal[] = sectionGoals(c, projected);
  const coverageKeys = new Set([...alwaysCounted(c.cands), ...focus.list.map((x) => x.topic.key)]);
  const coverage: GoalCoverage = {
    basis: c.basis,
    need: c.need,
    count: countCoverage(coverageRows(c.cands), coverageKeys),
    suggested: c.selection.must.map((x) => x.topic.key),
  };

  const sharpSections = SECTIONS.filter(
    (s) => evidence.filter((e) => e.section === s && evidenceAge(e, today) <= SHARP_MOCK_DAYS).length >= SHARP_TESTS_PER_SECTION
  );
  const anyFresh = evidence.some((e) => evidenceAge(e, today) <= MOCK_FRESH_DAYS);
  const confidence: PlanConfidence =
    sharpSections.length === SECTIONS.length ? "sharp" : learner.totalAnswered >= GOOD_CONFIDENCE_ANSWERS || anyFresh ? "good" : "rough";

  const currentTotal = SECTIONS.reduce((sum, s) => sum + c.current.bySection[s], 0);
  const latestMarks = SECTIONS.every((s) => c.current.latest[s] !== null)
    ? Math.round(SECTIONS.reduce((sum, s) => sum + (c.current.latest[s] ?? 0), 0))
    : null;

  return {
    targetPercentile: inputs.targetPercentile,
    strategy,
    examDate: inputs.examDate,
    targetMarks: Math.round(c.targetMarks),
    maxMarks: PAPER_MAX_MARKS,
    currentMarks: Math.round(currentTotal),
    currentSource: c.current.source,
    latestMarks,
    nowPercentile: percentileOf(currentTotal),
    latestPercentile: latestMarks === null ? null : percentileOf(latestMarks),
    fewestTests: Math.min(...SECTIONS.map((s) => c.current.tests[s])),
    aboveTarget: aboveTarget(c.current, c.targetMarks, inputs.targetPercentile),
    sections,
    topics,
    coverage,
    time: strategyTimes[strategy],
    strategyTimes,
    daysLeft,
    phase: daysLeft > SHARPEN_FROM_DAYS ? "build" : daysLeft > MOCK_FROM_DAYS ? "sharpen" : "mock",
    confidence,
    estimated: true,
  };
}
