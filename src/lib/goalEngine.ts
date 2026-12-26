// goalEngine — pure: works backwards from a target percentile to the marks each section needs and the topics worth preparing for them
//
// target percentile → marks (total + section minimums) → where the student is now → topics ranked by marks
// per hour at this student's ability and speed → Focus / If time / Later → the minutes a day that needs until the
// exam. Deterministic: arithmetic over the learner model, real past-paper topic counts and hours learned from the
// cohort's logs (a hand table until there is enough data); every topic carries a one-line reason.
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
  FIRST_PASS_SHARE,
  PRACTICE_SHIFT_PRIOR_PRECISION,
  PRACTICE_SHIFT_ANCHOR_ANSWERS,
  MIN_SPEED_FACTOR,
  MAX_GAP_SHARE,
  MAX_FIT_DROP,
  MIN_COUNTED_SHARE,
  SECTION_PACE_SECONDS,
  MOCK_FRESH_DAYS,
  MOCK_FROM_DAYS,
  PAPER_DIFFICULTIES,
  PAPER_QUESTIONS,
  NEGLIGIBLE_GAIN,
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
  AnswerLogEntry,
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
import { SECTIONS, THETA_RELIABLE, THETA_SCRATCH, isReliable, pCorrect, topicAbility } from "./learnerModel";
import { isPracticeQuestion } from "./learnerTopicMap";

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
  /** Each tested section's new answers since its latest test (first meetings only), judged against learnerAtTest. */
  answersSinceTest: Partial<Record<PyqSection, AnswerLogEntry[]>>;
  /** Hours to make each topic reliable for a typical student, learned from the logs where there is enough data. */
  topicHours: Record<string, number>;
  /** This student's pace of learning against the cohort's (1 = typical); scales their hours. */
  learningRate: number;
  today: string;
};

export { THETA_RELIABLE };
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
  /** Expected marks a question is worth now: at ability theta, cut for a topic the student is too slow at. */
  nowPerQuestion: number;
  /** Questions per paper, scaled so a section's topics add up to the section's questions. */
  perPaper: number;
  mcqShare: number;
  gain: number;
  hours: number;
  done: boolean;
  /** Strong on average but not yet on the evidence: a few more answers confirm it. It counts as covered. */
  confirm: boolean;
};

/** A shift of every topic's ability in a section, so the model agrees with what the section's tests say. */
type SectionShift = Partial<Record<PyqSection, number>>;

/** Marks a section is worth by practice alone: each topic's expected marks per paper at the student's ability and speed. */
function practiceSectionMarks(cands: Candidate[], s: PyqSection): number {
  return cands.filter((c) => c.topic.section === s).reduce((sum, c) => sum + c.perPaper * c.nowPerQuestion, 0);
}

const ANCHOR_RANGE = 6;
const ANCHOR_STEPS = 40;

/**
 * The shift of a section's topic abilities that makes the model's marks for the section equal `marks` (bisection: marks
 * rise with ability). Tests set the level, practice keeps each topic's place relative to the others.
 */
function anchorShift(learner: LearnerState, weights: Record<string, TopicWeight>, pace: Pace, s: PyqSection, marks: number): number {
  let low = -ANCHOR_RANGE;
  let high = ANCHOR_RANGE;
  for (let i = 0; i < ANCHOR_STEPS; i++) {
    const mid = (low + high) / 2;
    if (practiceSectionMarks(candidates(learner, weights, pace, { [s]: mid }), s) < marks) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** In a timed paper a slow topic's questions are partly left unattempted: its marks scale with the pace it keeps. */
function speedFactor(learner: LearnerState, key: string): number {
  const t = learner.topics[key];
  if (t?.speed !== "slow" || !t.medianTimeSec) return 1;
  return Math.max(MIN_SPEED_FACTOR, SECTION_PACE_SECONDS[t.section] / t.medianTimeSec);
}

type Pace = Pick<GoalInputs, "topicHours" | "learningRate">;
const TYPICAL_PACE: Pace = { topicHours: {}, learningRate: 1 };

function candidates(learner: LearnerState, weights: Record<string, TopicWeight>, pace: Pace, shift: SectionShift = {}): Candidate[] {
  return SECTIONS.flatMap((section) => {
    const topics = LEARNER_TOPICS.filter((t) => t.section === section);
    const total = topics.reduce((sum, t) => sum + (weights[t.key]?.perPaper ?? 0), 0);
    const scale = total > 0 ? PAPER_QUESTIONS[section] / total : 0;
    return topics.map((topic) => {
      const own = topicAbility(learner, topic.key, topic.section);
      const { sigma } = own;
      const theta = own.theta + (shift[section] ?? 0);
      const w = weights[topic.key] ?? { perPaper: 0, mcqShare: 1 };
      const perPaper = w.perPaper * scale;
      const nowPerQuestion = expectedMarksPerQuestion(theta, w.mcqShare) * speedFactor(learner, topic.key);
      // The section's ability stands in for an untouched topic's when estimating marks, but a topic is only called
      // done on its own answers, and only once even the low end of its estimate is reliable.
      const done = (learner.topics[topic.key]?.answered ?? 0) > 0 && isReliable(own.theta, sigma) && speedFactor(learner, topic.key) === 1;
      const confirm = !done && theta >= THETA_RELIABLE;
      const gain = done ? 0 : Math.max(0, perPaper * (expectedMarksPerQuestion(THETA_RELIABLE, w.mcqShare) - nowPerQuestion));
      // A first pass through a chapter costs about the same whoever does it; only the rest scales with the gap. Gain
      // grows with the gap too, so without the fixed part the two cancelled and ability never reordered topics.
      const gapShare = Math.min(MAX_GAP_SHARE, Math.max(MIN_HOURS_SHARE, (THETA_RELIABLE - theta) / (THETA_RELIABLE - THETA_SCRATCH)));
      const base = (pace.topicHours[topic.key] ?? topic.baseHours) / pace.learningRate;
      const hours = done ? 0 : base * (FIRST_PASS_SHARE + (1 - FIRST_PASS_SHARE) * gapShare);
      return { topic, theta, nowPerQuestion, perPaper, mcqShare: w.mcqShare, gain, hours, done, confirm };
    });
  });
}

const evidenceAge = (e: SectionEvidence, today: string) => daysBetween(dateIST(new Date(e.at)), today);

/**
 * A section's timed results to count, newest first, each scaled to the current paper's marks: the recent ones, or
 * once all are old, just the latest. Dropping an old test for the practice-only estimate would change "now" overnight
 * with nothing new learned; anchored on it, practice since keeps moving the estimate within its cap.
 */
function countedScores(inputs: GoalInputs, s: PyqSection): { scores: number[]; fresh: number } {
  const all = inputs.evidence.filter((e) => e.section === s && e.totalMarks > 0).sort((a, b) => b.at.localeCompare(a.at));
  const fresh = all.filter((e) => evidenceAge(e, inputs.today) <= MOCK_FRESH_DAYS).slice(0, RECENT_TESTS);
  const used = fresh.length > 0 ? fresh : all.slice(0, 1);
  // Negative marking can take a test below zero; it counts as it is (the section's "now" is floored later), so the
  // "latest tests say" figure matches the result page.
  return { scores: used.map((e) => (e.score / e.totalMarks) * sectionMaxMarks(s)), fresh: fresh.length };
}

/**
 * What the plan counts a section at: the average of its recent tests, less the usual test-to-test swing shrunk
 * by √tests, so a single high score is not taken as the student's level. With no test, the practice estimate.
 */
export function countedSectionMarks(scores: number[], section: PyqSection): number {
  if (scores.length === 0) return 0;
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  // A fixed swing would wipe out a low score entirely (7 of 72 counted as 0), so a test always keeps most of its score.
  return Math.max(mean * MIN_COUNTED_SHARE, mean - (SCORE_SWING_SHARE * sectionMaxMarks(section)) / Math.sqrt(scores.length));
}

/**
 * Progress tracked quietly between tests: whether the answers since a section's latest test come out better or
 * worse than the model at that test predicted. Each answer's surprise (right minus its predicted chance) adds up
 * to a shift in ability, held back by a prior of no change; a student who has not improved gets surprises that
 * cancel, so the estimate settling on their level no longer reads as progress. Practice questions sit on their own
 * band scale, which may be easier or harder than the papers the test came from, so they are judged against the
 * student's own first practice answers after the test (only later change counts), not against the test directly.
 * Capped, so a burst of easy answers cannot claim more than a real test would show.
 */
export function practiceSince(inputs: Pick<GoalInputs, "learnerAtTest" | "answersSinceTest" | "weights" | "topicHours" | "learningRate">, s: PyqSection): number {
  const before = inputs.learnerAtTest[s];
  const answers = inputs.answersSinceTest[s] ?? [];
  if (!before || answers.length === 0) return 0;
  const judged = answers.map((e) => {
    const { theta } = e.topicKey ? topicAbility(before, e.topicKey, s) : { theta: before.sections[s].theta };
    const p = pCorrect(theta, e.difficulty);
    return { practice: isPracticeQuestion(e), residual: (e.correct ? 1 : 0) - p, information: p * (1 - p) };
  });
  const practice = judged.filter((j) => j.practice);
  const anchors = practice.slice(0, PRACTICE_SHIFT_ANCHOR_ANSWERS);
  const bias = anchors.length > 0 ? anchors.reduce((sum, j) => sum + j.residual, 0) / anchors.length : 0;
  let surprise = 0;
  let information = 0;
  for (const j of [...judged.filter((x) => !x.practice), ...practice.slice(PRACTICE_SHIFT_ANCHOR_ANSWERS)]) {
    surprise += j.residual - (j.practice ? bias : 0);
    information += j.information;
  }
  const shift = surprise / (information + PRACTICE_SHIFT_PRIOR_PRECISION);
  const atTest = candidates(before, inputs.weights, inputs).filter((c) => c.topic.section === s);
  const marks = atTest.reduce(
    (sum, c) => sum + c.perPaper * (expectedMarksPerQuestion(c.theta + shift, c.mcqShare) - expectedMarksPerQuestion(c.theta, c.mcqShare)),
    0
  );
  const cap = PRACTICE_SHIFT_CAP * sectionMaxMarks(s);
  return Math.max(-cap, Math.min(cap, marks));
}

type Current = {
  bySection: Record<PyqSection, number>;
  /** Sections whose marks come from a timed test (recent, or the latest when all are old). */
  tested: Set<PyqSection>;
  tests: Record<PyqSection, number>;
  latest: Record<PyqSection, number | null>;
  source: GoalPlan["currentSource"];
};

function currentMarks(inputs: GoalInputs, cands: Candidate[]): Current {
  const { learner } = inputs;
  const bySection = {} as Record<PyqSection, number>;
  const tests = {} as Record<PyqSection, number>;
  const latest = {} as Record<PyqSection, number | null>;
  const tested = new Set<PyqSection>();
  for (const s of SECTIONS) {
    const { scores, fresh } = countedScores(inputs, s);
    tests[s] = fresh;
    latest[s] = fresh > 0 ? scores[0] : null;
    if (scores.length > 0) tested.add(s);
    const marks = scores.length > 0 ? countedSectionMarks(scores, s) + practiceSince(inputs, s) : practiceSectionMarks(cands, s);
    bySection[s] = Math.min(sectionMaxMarks(s), Math.max(0, marks));
  }
  const source = tested.size === SECTIONS.length ? "tests" : learner.totalAnswered >= MIN_ANSWERS_FOR_ESTIMATE || tested.size > 0 ? "practice" : "none";
  return { bySection, tested, tests, latest, source };
}

/** Marks on the current paper as an estimated percentile, to one decimal. */
/** Shown percentiles stop here: "100 percentile" claims more than any estimate can. */
const MAX_SHOWN_PERCENTILE = 99.9;
export const percentileOf = (marks: number) =>
  Math.min(MAX_SHOWN_PERCENTILE, Math.round((estimatePercentile("", marks, PAPER_MAX_MARKS).value ?? 0) * 10) / 10);

/**
 * When the counted marks already reach the target, and every section clears its minimum (a total past the target with a
 * section below its cutoff is not above the target): the percentile they stand for and the next two goals above it.
 */
function aboveTarget(current: Current, targetMarks: number, minimums: Record<PyqSection, number>): GoalPlan["aboveTarget"] {
  const total = SECTIONS.reduce((sum, s) => sum + current.bySection[s], 0);
  if (current.source === "none" || total < targetMarks || SECTIONS.some((s) => current.bySection[s] < minimums[s])) return null;
  const percentile = percentileOf(total);
  return { percentile, suggestions: TARGET_STEPS.filter((p) => p > percentile).slice(0, 2) };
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
const alwaysCounted = (cands: Candidate[]) => cands.filter((c) => c.done || c.confirm || c.topic.daily).map((c) => c.topic.key);

/** The marks a plan's sections reach: each section's marks now plus its Focus topics' gains, up to the section's total. */
const reachOf = (projected: Record<PyqSection, number>) => SECTIONS.reduce((sum, s) => sum + Math.min(sectionMaxMarks(s), projected[s]), 0);

/**
 * "Best chapters": the foundations first, then the best value in each section until it reaches its minimum, then the
 * best value overall until the chapters cover the need (the picker's meter applies the same rule, so the two agree).
 * Then on, while what the chapters can add still falls short: each section to its minimum marks, then the target.
 * Covering enough questions is not enough when this student would gain too little from them.
 */
function selectByCoverage(
  cands: Candidate[],
  current: Record<PyqSection, number>,
  need: CoverageNeed,
  targetMarks: number,
  minimumMarks: Record<PyqSection, number>
): Selection {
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
  for (const s of SECTIONS) {
    for (const c of open.filter((x) => x.topic.section === s)) {
      if (projected[s] >= minimumMarks[s]) break;
      pick(c, true);
    }
  }
  for (const c of open) {
    if (reachOf(projected) >= targetMarks) break;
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
export function estimateCurrentMarks(
  inputs: Pick<GoalInputs, "learner" | "weights" | "evidence" | "learnerAtTest" | "answersSinceTest" | "today"> & Partial<Pace>
): number {
  const full: GoalInputs = { ...TYPICAL_PACE, ...inputs, targetPercentile: 0, strategy: "selective", pickedTopics: null, examDate: inputs.today };
  const current = currentMarks(full, candidates(full.learner, full.weights, full));
  return SECTIONS.reduce((sum, s) => sum + current.bySection[s], 0);
}

function core(inputs: GoalInputs, percentile: number): Core {
  const current = currentMarks(inputs, candidates(inputs.learner, inputs.weights, inputs));
  // A tested section's topics are moved to agree with its test: a student who scored nothing has everything ahead,
  // whatever a few practice answers suggested.
  const shift = Object.fromEntries(
    [...current.tested].map((s) => [s, anchorShift(inputs.learner, inputs.weights, inputs, s, current.bySection[s])])
  ) as SectionShift;
  const cands = candidates(inputs.learner, inputs.weights, inputs, shift);
  const fraction = fractionForPercentile(percentile);
  const targetMarks = Math.min(PAPER_MAX_MARKS, fraction * PAPER_MAX_MARKS * (1 + TARGET_BUFFER));
  const minimums = Object.fromEntries(SECTIONS.map((s) => [s, SECTION_MIN_SHARE * fraction * sectionMaxMarks(s)])) as Record<PyqSection, number>;
  const basis = coverageBasis(cands);
  const need = coverageNeed(percentile, basis);
  const selection = selectByCoverage(cands, current.bySection, need, targetMarks, minimums);
  const picked = inputs.pickedTopics?.length ? selectPicked(cands, current.bySection, inputs.pickedTopics) : null;
  return { fraction, targetMarks, minimums, selection, picked, basis, need, cands, current };
}

/** "Prepare everything" means every topic recent papers actually ask, those to confirm included; one never asked is skipped. */
const everyTopic = (c: Core) => c.cands.filter((x) => !x.done && x.perPaper > 0 && (x.gain > 0 || x.confirm));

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

/** The goal a plan reaching `marks` can honestly aim for: its target carries the buffer, so the buffer comes off first. */
const reachablePercentile = (marks: number) => Math.floor(percentileOf(marks / (1 + TARGET_BUFFER)) / PERCENTILE_STEP) * PERCENTILE_STEP;

/** Rounding of gains: a plan this close to the target counts as reaching it. */
const REACH_SLACK = 0.5;

/** Each section's marks if the student makes every topic on `list` reliable. */
function projectedFor(c: Core, list: Candidate[]): Record<PyqSection, number> {
  return Object.fromEntries(
    SECTIONS.map((s) => [s, c.current.bySection[s] + list.filter((x) => x.topic.section === s).reduce((sum, x) => sum + x.gain, 0)])
  ) as Record<PyqSection, number>;
}

/** What a list of Focus topics can reach: its marks, and the sections it leaves below their minimum. */
function reachFor(c: Core, list: Candidate[]): { marks: number; short: PyqSection[] } {
  const projected = projectedFor(c, list);
  return { marks: reachOf(projected), short: SECTIONS.filter((s) => Math.min(sectionMaxMarks(s), projected[s]) + REACH_SLACK < c.minimums[s]) };
}

const reaches = (c: Core, list: Candidate[]) => {
  const r = reachFor(c, list);
  return r.marks + REACH_SLACK >= c.targetMarks && r.short.length === 0;
};

const PERCENTILE_STEP = 0.5;
/** Fewer questions a paper than this reads as "rarely asked". */
const RARE_PER_PAPER = 0.5;
/** A section known only from practice is counted as if half a test backed it: its swing is twice a test's. */
const PRACTICE_ONLY_SWING_DIVISOR = 0.5;

/**
 * Minutes a day the hours need before the mock weeks (the path promises the target by then), after reviews take their
 * share.
 */
function minutesPerDay(hours: number, daysLeft: number): number {
  const studyDays = daysLeft - MOCK_FROM_DAYS;
  if (studyDays <= 0) return Infinity;
  return Math.max(MIN_DAILY_MINUTES, Math.ceil(((hours * 60) / (studyDays * STUDY_SHARE)) / MINUTES_STEP) * MINUTES_STEP);
}

function planTime(inputs: GoalInputs, c: Core, strategy: PlanStrategy, daysLeft: number): PlanTime {
  const hoursNeeded = mustHours(c, strategy, daysLeft);
  // In the last weeks the days go to mocks and reviewing them; topic work is whatever the mocks show, not a quota
  // to fit, so there is nothing to call too big.
  if (daysLeft > 0 && daysLeft <= MOCK_FROM_DAYS) return { hoursNeeded: round1(hoursNeeded), minutesPerDay: 0, fits: true, fittingPercentile: null };
  const minutes = minutesPerDay(hoursNeeded, daysLeft);
  const fits = minutes <= MAX_DAILY_MINUTES;
  // Under "everything" the hours do not depend on the target, so a lower target is no option there. A goal far below
  // the student's own is no answer either: offered only within MAX_FIT_DROP points, and only one the plan can reach.
  let fittingPercentile: number | null = null;
  if (!fits && strategy === "selective" && daysLeft > 0) {
    const lowest = Math.max(TARGET_PERCENTILE_MIN, inputs.targetPercentile - MAX_FIT_DROP);
    for (let p = inputs.targetPercentile - PERCENTILE_STEP; p >= lowest; p -= PERCENTILE_STEP) {
      const at = core(inputs, p);
      if (minutesPerDay(mustHours(at, strategy, daysLeft), daysLeft) <= MAX_DAILY_MINUTES && reaches(at, focusList(at, strategy, daysLeft).list)) {
        fittingPercentile = round1(p);
        break;
      }
    }
  }
  return { hoursNeeded: round1(hoursNeeded), minutesPerDay: Number.isFinite(minutes) ? minutes : 0, fits, fittingPercentile };
}


/** How a topic came onto the Focus list, for its reason. */
type FocusReason = { forMinimum: boolean; widened: boolean; strategy: PlanStrategy };

function whyFor(c: Candidate, decision: TopicDecision, { forMinimum, widened, strategy }: FocusReason): string {
  const gain = round1(c.gain);
  const small = c.gain < NEGLIGIBLE_GAIN;
  const hours = c.hours < 1 ? "under an hour" : `~${Math.round(c.hours)} h`;
  const perPaper = round1(c.perPaper);
  switch (decision) {
    case "done":
      return "Already reliable. Reviews keep it that way.";
    case "must":
      if (c.confirm) return "Looks strong already: a few more answers will confirm it.";
      if (strategy === "custom") {
        return c.perPaper < RARE_PER_PAPER ? "In your chapters, though rarely asked in recent papers." : `In your chapters: about ${perPaper} questions a paper, ${hours} to make it reliable.`;
      }
      if (c.topic.foundation) {
        return small
          ? `A foundation other chapters build on: you are nearly there, so a little practice keeps it solid.`
          : `A foundation other chapters build on: worth about ${gain} more marks in a CAT paper, ${hours}.`;
      }
      if (small) return "Nearly reliable already: a little practice keeps it there.";
      if (forMinimum) return `Lifts ${c.topic.section} towards its cutoff: worth about ${gain} more marks in a CAT paper, ${hours} of work.`;
      if (widened) return `Builds your base while there is time: worth about ${gain} more marks in a CAT paper, ${hours}.`;
      return `Worth about ${gain} more marks in a CAT paper once you are reliable at it, ${hours} of work.`;
    case "bonus":
      if (c.confirm) return "Looks strong already: a few more answers will confirm it.";
      return `Next best value: +${gain} marks for ${hours}. Add it once your Focus topics are going well.`;
    case "skip":
      if (c.confirm) return "Looks strong already. A few answers will confirm it when you have time.";
      return perPaper < RARE_PER_PAPER
        ? `Rarely asked in recent papers (${perPaper} a paper), so it waits.`
        : `Not now: more hours per mark than your Focus topics. It comes in once they are strong.`;
  }
}

/**
 * Each section's marks now, its floor and what the plan aims for. A plan that reaches its target aims for it, scaled
 * down above the floors when the topics promise more. One that cannot shows what its topics really reach, so the table
 * says the same as the warning above it.
 */
function sectionGoals(c: Core, projected: Record<PyqSection, number>, reachable: boolean): SectionGoal[] {
  const aim = (s: PyqSection) => Math.min(sectionMaxMarks(s), Math.max(c.minimums[s], projected[s]));
  const total = SECTIONS.reduce((sum, s) => sum + aim(s), 0);
  const floors = SECTIONS.reduce((sum, s) => sum + Math.max(c.minimums[s], c.current.bySection[s]), 0);
  const scale = total > c.targetMarks && total > floors ? Math.max(0, (c.targetMarks - floors) / (total - floors)) : 1;
  return SECTIONS.map((s) => {
    const base = Math.max(c.minimums[s], c.current.bySection[s]);
    const target = !reachable ? projected[s] : total > c.targetMarks ? base + Math.max(0, aim(s) - base) * scale : aim(s);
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
    .filter((x) => !x.done && (x.gain > 0 || x.confirm) && !mustKeys.has(x.topic.key))
    .sort((a, b) => b.gain / b.hours - a.gain / a.hours);
  const bonusKeys = new Set(rest.slice(0, BONUS_COUNT).map((x) => x.topic.key));

  const topics: TopicPlan[] = c.cands.map((x) => {
    const decision: TopicDecision = x.done ? "done" : mustKeys.has(x.topic.key) ? "must" : bonusKeys.has(x.topic.key) ? "bonus" : "skip";
    const state = learner.topics[x.topic.key];
    return {
      speed: state?.speed ?? null,
      key: x.topic.key,
      href: null,
      name: x.topic.name,
      section: x.topic.section,
      group: x.topic.group,
      level: state?.level ?? "not_started",
      decision,
      perPaper: round1(x.perPaper),
      gain: round1(x.gain),
      hours: round1(x.hours),
      why: whyFor(x, decision, {
        // "Towards its cutoff" only while the section really is below it.
        forMinimum: c.selection.minimumPicks.has(x.topic.key) && c.current.bySection[x.topic.section] < c.minimums[x.topic.section],
        widened: focus.widened.has(x.topic.key),
        strategy,
      }),
    };
  });

  const projected = projectedFor(c, focus.list);
  const planReach = reachFor(c, focus.list);
  const reachable = reaches(c, focus.list);
  const bestReach = reachFor(c, everyTopic(c));
  const sections: SectionGoal[] = sectionGoals(c, projected, reachable);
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
  // How far "now" could be off: each section's test-to-test swing shrunk by its tests, twice that where only
  // practice says anything; added up as independent errors.
  const band = Math.sqrt(
    SECTIONS.reduce((sum, s) => {
      const n = c.current.tests[s];
      const sd = (SCORE_SWING_SHARE * sectionMaxMarks(s)) / (n > 0 ? Math.sqrt(n) : PRACTICE_ONLY_SWING_DIVISOR);
      return sum + sd * sd;
    }, 0)
  );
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
    nowPercentileRange: [percentileOf(Math.max(0, currentTotal - band)), percentileOf(Math.min(PAPER_MAX_MARKS, currentTotal + band))],
    latestPercentile: latestMarks === null ? null : percentileOf(latestMarks),
    fewestTests: Math.min(...SECTIONS.map((s) => c.current.tests[s])),
    aboveTarget: aboveTarget(c.current, c.targetMarks, c.minimums),
    reach: {
      reachable,
      marks: Math.round(planReach.marks),
      percentile: reachablePercentile(planReach.marks),
      short: planReach.short,
      bestPercentile: reachablePercentile(bestReach.marks),
    },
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
