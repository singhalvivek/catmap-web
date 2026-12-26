// cohortStats — what the whole cohort's answer log teaches the plan: the practice-band difficulty scale against the past-paper crowd scale, how fast ability grows per hour on each topic, and each student's pace; computed daily, read cheaply
import { unstable_cache } from "next/cache";
import type { AnswerLogEntry, LearnerState } from "@/app/cat-prep/models/learner";
import { ANSWER_LOG_COLLECTION, COHORT_STATS_COLLECTION } from "@/constants/collections";
import { LEARNER_TOPICS } from "@/constants/learnerTopics";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import { THETA_RELIABLE, THETA_SCRATCH, buildLearnerState, logit, median } from "./learnerModel";
import { BAND_DIFFICULTY, type DifficultyBand } from "@/constants/plan";
import { isPracticeQuestion } from "./learnerTopicMap";
import { getDb } from "./mongodb";

const BAND_STEPS = BAND_DIFFICULTY;
type Band = DifficultyBand;
const BANDS = Object.keys(BAND_STEPS) as Band[];

/** Answers a band, and past-paper answers overall, need before the calibration moves anything. */
export const CALIBRATION_MIN_ANSWERS = 200;
const MAX_OFFSET = 1.5;
/** Students measured on a topic before its learned hours outweigh the hand table equally. */
export const HOURS_PRIOR_STUDENTS = 20;
/** Answering is about half of the work on a topic: reading solutions and revising take as long again. */
export const PRACTICE_OVERHEAD = 2;
/**
 * Growth is measured from a topic's GROWTH_FROM_ANSWER-th answer (the estimate has left its prior by then) to its
 * latest, for students with at least GROWTH_MIN_ANSWERS answers and GROWTH_MIN_HOURS of work in between.
 */
export const GROWTH_FROM_ANSWER = 3;
export const GROWTH_MIN_ANSWERS = 10;
const GROWTH_MIN_HOURS = 0.2;
/** Below this median growth (logits an hour) a topic's measurement says nothing usable; the hand table stays. */
const MIN_USABLE_RATE = 0.05;
/** Learned hours stay within this factor of the hand table either way, so one odd cohort cannot upend the plan. */
export const HOURS_LIMITS = { min: 0.5, max: 2 } as const;
/** Topics measured for a student before their own pace counts as much as the typical one. */
export const PACE_PRIOR_TOPICS = 3;
export const PACE_LIMITS = { min: 0.6, max: 1.6 } as const;
/**
 * Students with full mocks needed before the reliable and weak thresholds may be re-fitted against mock results.
 * Until then the plan keeps its fixed thresholds; the stats report how far there is to go.
 */
export const REFIT_MIN_STUDENTS = 200;
const COHORT_DOC_ID = "current";
const DAY_SECONDS = 86400;
const FALLBACK_SOLVE_SEC = 100;

/** How fast ability grew per hour of work on a topic, across the students measured on it. */
export type TopicCohort = { students: number; medianRate: number };

export type CohortStats = {
  computedAt: string;
  students: number;
  /** Added to a practice answer's band step to put it on the crowd scale; 0 until there is enough data. */
  bandOffsets: Record<Band, number>;
  calibrationSample: { pyqAnswers: number; bandAnswers: Record<Band, number> };
  topics: Record<string, TopicCohort>;
  /** True once REFIT_MIN_STUDENTS students have mocks: the thresholds could then be re-fitted. */
  refitReady: boolean;
};

export const EMPTY_COHORT: CohortStats = {
  computedAt: new Date(0).toISOString(),
  students: 0,
  bandOffsets: { Easy: 0, Medium: 0, "Medium-Hard": 0, Hard: 0 },
  calibrationSample: { pyqAnswers: 0, bandAnswers: { Easy: 0, Medium: 0, "Medium-Hard": 0, Hard: 0 } },
  topics: {},
  refitReady: false,
};

const clampP = (p: number) => Math.min(0.99, Math.max(0.01, p));

const bandOf = (difficulty: number): Band | null => BANDS.find((b) => BAND_STEPS[b] === difficulty) ?? null;

// ---- Pure: the maths, tested on its own ----

export type CalibrationInput = {
  /** First answers to past-paper questions by students who also practise: count, correct and mean difficulty. */
  pyq: { n: number; correct: number; meanDifficulty: number };
  bands: Record<Band, { n: number; correct: number }>;
};

/**
 * The pool's ability on the crowd scale is about logit(accuracy) + mean difficulty over its past-paper answers. A band
 * the same pool gets right at rate a then sits at ability − logit(a); its offset is that minus the band's own step.
 */
export function bandOffsetsFrom(input: CalibrationInput): Record<Band, number> {
  const offsets = { ...EMPTY_COHORT.bandOffsets };
  if (input.pyq.n < CALIBRATION_MIN_ANSWERS) return offsets;
  const ability = logit(clampP(input.pyq.correct / input.pyq.n)) + input.pyq.meanDifficulty;
  for (const band of BANDS) {
    const { n, correct } = input.bands[band];
    if (n < CALIBRATION_MIN_ANSWERS) continue;
    const offset = ability - logit(clampP(correct / n)) - BAND_STEPS[band];
    offsets[band] = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, offset));
  }
  return offsets;
}

/** Entries with practice difficulties moved onto the crowd scale, so the model and question choice use one scale. */
export function calibrateEntries(entries: AnswerLogEntry[], offsets: Record<Band, number>): AnswerLogEntry[] {
  if (BANDS.every((b) => offsets[b] === 0)) return entries;
  return entries.map((e) => {
    const band = isPracticeQuestion(e) ? bandOf(e.difficulty) : null;
    return band ? { ...e, difficulty: e.difficulty + offsets[band] } : e;
  });
}

/** A practice question's band difficulty on the crowd scale. */
export const calibratedBand = (difficulty: number, offsets: Record<Band, number>) => {
  const band = bandOf(difficulty);
  return band ? difficulty + offsets[band] : difficulty;
};

/**
 * For each topic with enough practice, how fast this student's ability on it grew: logits per hour of work, from the
 * topic's GROWTH_FROM_ANSWER-th answer to its latest. Every student counts, not only those who got a topic reliable.
 */
export function topicGrowthRates(entries: AnswerLogEntry[], now: Date): Map<string, number> {
  const track = new Map<string, { from: number | null; theta: number; answered: number; seconds: number }>();
  buildLearnerState(entries, now, ({ key, answered, theta, timeSec, own }) => {
    if (!own) return;
    const t = track.get(key) ?? { from: null, theta, answered: 0, seconds: 0 };
    // From the first own answer at or past the GROWTH_FROM_ANSWER-th: a shared chapter's answer may have been that one.
    if (t.from === null && answered >= GROWTH_FROM_ANSWER) t.from = theta;
    else if (t.from !== null) t.seconds += timeSec ?? FALLBACK_SOLVE_SEC;
    t.theta = theta;
    t.answered = answered;
    track.set(key, t);
  });
  const rates = new Map<string, number>();
  for (const [key, t] of track) {
    const hours = (t.seconds * PRACTICE_OVERHEAD) / 3600;
    if (t.from === null || t.answered < GROWTH_MIN_ANSWERS || hours < GROWTH_MIN_HOURS) continue;
    rates.set(key, (t.theta - t.from) / hours);
  }
  return rates;
}


/**
 * Hours to take a topic from scratch to reliable at the cohort's measured growth rate, blended with the hand table by
 * how many students the measurement rests on, and kept within HOURS_LIMITS of it.
 */
export function learnedHours(cohort: CohortStats): Record<string, number> {
  return Object.fromEntries(
    LEARNER_TOPICS.map((t) => {
      const c = cohort.topics[t.key];
      if (!c || c.students === 0 || c.medianRate < MIN_USABLE_RATE) return [t.key, t.baseHours];
      const measured = (THETA_RELIABLE - THETA_SCRATCH) / c.medianRate;
      const blended = (c.students * measured + HOURS_PRIOR_STUDENTS * t.baseHours) / (c.students + HOURS_PRIOR_STUDENTS);
      return [t.key, Math.min(HOURS_LIMITS.max * t.baseHours, Math.max(HOURS_LIMITS.min * t.baseHours, blended))];
    })
  );
}

/**
 * This student's pace against the cohort's: on each topic measured for both, their growth rate over the cohort's
 * median. Shrunk towards typical until a few topics back it.
 */
export function learningRate(own: Map<string, number>, cohort: CohortStats): number {
  const ratios = [...own].flatMap(([key, rate]) => {
    const c = cohort.topics[key];
    return c && c.students > 0 && c.medianRate >= MIN_USABLE_RATE ? [Math.max(0, rate) / c.medianRate] : [];
  });
  if (ratios.length === 0) return 1;
  const ownRatio = median(ratios) ?? 1;
  const rate = (ratios.length * ownRatio + PACE_PRIOR_TOPICS) / (ratios.length + PACE_PRIOR_TOPICS);
  return Math.max(PACE_LIMITS.min, Math.min(PACE_LIMITS.max, rate));
}

// ---- Daily compute (cron) and cached read ----

type PoolRow = { _id: number; n: number; correct: number };

async function calibrationInput(): Promise<CalibrationInput> {
  const log = (await getDb()).collection<AnswerLogEntry>(ANSWER_LOG_COLLECTION);
  // The same students on both sides, so the comparison is between scales, not between groups of students.
  const practising = new Set((await log.distinct("uid", { source: "practice" })) as string[]);
  const both = ((await log.distinct("uid", { source: { $in: ["pyq_mock", "pyq_section"] } })) as string[]).filter((uid) => practising.has(uid));
  const [pyq] = await log
    .aggregate<{ n: number; correct: number; meanDifficulty: number }>([
      { $match: { uid: { $in: both }, source: { $in: ["pyq_mock", "pyq_section"] } } },
      { $group: { _id: null, n: { $sum: 1 }, correct: { $sum: { $cond: ["$correct", 1, 0] } }, meanDifficulty: { $avg: "$difficulty" } } },
    ])
    .toArray();
  const bandRows = await log
    .aggregate<PoolRow>([
      // Practice on a past paper carries crowd-scale difficulty, which can land on a band step by chance.
      { $match: { uid: { $in: both }, source: "practice", setKey: { $nin: PYQ_PAPERS.map((p) => p.slug) }, difficulty: { $in: Object.values(BAND_STEPS) } } },
      { $group: { _id: "$difficulty", n: { $sum: 1 }, correct: { $sum: { $cond: ["$correct", 1, 0] } } } },
    ])
    .toArray();
  const bands = Object.fromEntries(
    BANDS.map((b) => {
      const row = bandRows.find((r) => r._id === BAND_STEPS[b]);
      return [b, { n: row?.n ?? 0, correct: row?.correct ?? 0 }];
    })
  ) as CalibrationInput["bands"];
  return { pyq: pyq ?? { n: 0, correct: 0, meanDifficulty: 0 }, bands };
}

/** Replays every student's log once, oldest first: each topic's growth rate per student. */
async function topicCohorts(offsets: Record<Band, number>, now: Date): Promise<{ topics: Record<string, TopicCohort>; students: number; withMocks: number }> {
  const log = (await getDb()).collection<AnswerLogEntry>(ANSWER_LOG_COLLECTION);
  const rates: Record<string, number[]> = {};
  let students = 0;
  let withMocks = 0;

  const finish = (entries: AnswerLogEntry[]) => {
    if (entries.length === 0) return;
    students += 1;
    if (entries.some((e) => e.source === "pyq_mock")) withMocks += 1;
    for (const [key, rate] of topicGrowthRates(calibrateEntries(entries, offsets), now)) (rates[key] ??= []).push(rate);
  };

  let current: AnswerLogEntry[] = [];
  for await (const e of log.find({}, { projection: { _id: 0 } }).sort({ uid: 1, at: 1 })) {
    if (current.length > 0 && current[0].uid !== e.uid) {
      finish(current);
      current = [];
    }
    current.push(e);
  }
  finish(current);

  const topics = Object.fromEntries(Object.entries(rates).map(([key, rs]) => [key, { students: rs.length, medianRate: median(rs) ?? 0 }]));
  return { topics, students, withMocks };
}

/** Computes the cohort's numbers and stores them; run once a day by the cron. */
export async function refreshCohortStats(now: Date = new Date()): Promise<CohortStats> {
  const input = await calibrationInput();
  const bandOffsets = bandOffsetsFrom(input);
  const { topics, students, withMocks } = await topicCohorts(bandOffsets, now);
  const stats: CohortStats = {
    computedAt: now.toISOString(),
    students,
    bandOffsets,
    calibrationSample: { pyqAnswers: input.pyq.n, bandAnswers: Object.fromEntries(BANDS.map((b) => [b, input.bands[b].n])) as Record<Band, number> },
    topics,
    refitReady: withMocks >= REFIT_MIN_STUDENTS,
  };
  await (await getDb())
    .collection<CohortStats & { _id: string }>(COHORT_STATS_COLLECTION)
    .replaceOne({ _id: COHORT_DOC_ID }, stats, { upsert: true });
  return stats;
}

/** The latest stored numbers; the typical defaults before the first run. */
export const fetchCohortStats = unstable_cache(
  async (): Promise<CohortStats> => {
    const stats = await (await getDb())
      .collection<CohortStats & { _id: string }>(COHORT_STATS_COLLECTION)
      .findOne<CohortStats>({ _id: COHORT_DOC_ID }, { projection: { _id: 0 } });
    return stats ? { ...EMPTY_COHORT, ...stats } : EMPTY_COHORT;
  },
  ["plan-cohort-stats"],
  { revalidate: DAY_SECONDS / 24 }
);

/** This student's pace, from their own log and the cohort's numbers; typical until a topic has enough practice. */
export function studentPace(entries: AnswerLogEntry[], learner: LearnerState, cohort: CohortStats, now: Date): number {
  if (Object.values(learner.topics).every((t) => t.answered < GROWTH_MIN_ANSWERS)) return 1;
  return learningRate(topicGrowthRates(entries, now), cohort);
}
