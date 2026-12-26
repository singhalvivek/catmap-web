// learner — types for the personal plan: the answer log, the learner model, plan settings, the goal and today's plan
import type { PyqSection } from "./pyq";
import type { CoverageBasis, CoverageCount, CoverageNeed } from "@/lib/coverage";

export type AnswerSource = "practice" | "pyq_mock" | "pyq_section" | "daily" | "review";
/** Where a question can come back from as a spaced re-try (daily sets are left out: they are drawn from the same papers). */
export type ReviewableSource = Extract<AnswerSource, "practice" | "pyq_mock" | "pyq_section">;

/** One graded answer in `answer_log`. Practice keeps a question's first checked answer; mocks and daily sets keep each attempt. */
export type AnswerLogEntry = {
  uid: string;
  /** Unique per user: `practice:<qid>`, `pyq_mock:<paperSlug>:<qid>`, `pyq_section:<paperSlug>:<qid>`, `daily:<date>:<qid>` or `review:<qid>:<n>`. */
  key: string;
  source: AnswerSource;
  /** The player's storage key (practice) or the paper slug / date (mocks, daily). */
  setKey: string;
  qNum: number | null;
  qid: string;
  topicKey: string | null;
  section: PyqSection;
  correct: boolean;
  /** Item difficulty on the Rasch scale (about −3 easy … +3 hard); 0 when nothing is known. */
  difficulty: number;
  /** Approximate solve time; null when unknown (imported answers, idle gaps). */
  timeSec: number | null;
  /** Answers uploaded from a device after the fact carry the upload time, not the answer time. */
  imported: boolean;
  at: Date;
};

/** What a player sends when an answer is checked, or in bulk from the device after sign-in. */
export type PracticeAnswerReport = {
  setKey: string;
  qNum: number;
  given: string;
  timeSec: number | null;
};

export type TopicLevel = "not_started" | "just_started" | "weak" | "getting_there" | "strong";

/** Against a timed paper's pace: right but too slow to attempt in time, or fast and often wrong. */
export type TopicSpeed = "slow" | "careless" | null;

export type TopicState = {
  key: string;
  section: PyqSection;
  /** Rasch ability; P(correct on a medium question) = 1 / (1 + e^−theta). */
  theta: number;
  /** Uncertainty of theta (sd, logits): wide on a new topic, narrowing with each answer. */
  sigma: number;
  answered: number;
  correct: number;
  /** Correct among the last ten answers on this topic. */
  recentCorrect: number;
  recentAnswered: number;
  level: TopicLevel;
  lastAt: string | null;
  /** The last day this topic was practised and how it went, to bring it back after a bad set. */
  lastDay: { date: string; answered: number; correct: number } | null;
  /** Median seconds a question over the latest timed answers. */
  medianTimeSec: number | null;
  speed: TopicSpeed;
};

export type SectionState = { section: PyqSection; theta: number; sigma: number; answered: number; correct: number };

export type MistakeEntry = { qid: string; topicKey: string | null; section: PyqSection; setKey: string; qNum: number | null; at: string };

export type HabitState = { activeDays14: number; streak: number };

export type LearnerState = {
  topics: Record<string, TopicState>;
  sections: Record<PyqSection, SectionState>;
  mistakes: MistakeEntry[];
  habit: HabitState;
  totalAnswered: number;
};

export const PLAN_STRATEGIES = ["selective", "everything", "custom"] as const;
export type PlanStrategy = (typeof PLAN_STRATEGIES)[number];
/** The approaches the plan picks chapters for; "custom" is the student's own pick. */
export const PRESET_STRATEGIES = ["selective", "everything"] as const;

/** Asked one step at a time: the target first; the strategy once the starting sectionals show where the student stands. */
export type PlanSettings = {
  targetPercentile: number;
  strategy: PlanStrategy | null;
  /** The chapters the student ticked for "custom" (only real ticks: no prerequisites, strong or daily topics); kept when switching back to a preset. */
  pickedTopics: string[] | null;
};

/** One timed result in a section: a starting sectional, or that section of a full mock. */
export type SectionEvidence = { section: PyqSection; score: number; totalMarks: number; at: string };

export type TopicDecision = "must" | "bonus" | "skip" | "done";

export type TopicPlan = {
  key: string;
  /** Where to practise this topic next, filled in once the student's coverage is known; null when nothing is left. */
  href: string | null;
  name: string;
  section: PyqSection;
  group: string;
  level: TopicLevel;
  /** Slow or careless against a timed paper's pace, from the student's own solve times. */
  speed: TopicSpeed;
  decision: TopicDecision;
  /** Questions per paper on this topic, from recent real CAT papers. */
  perPaper: number;
  /** Expected marks per paper this topic adds once reliable. */
  gain: number;
  hours: number;
  why: string;
};

export type SectionGoal = {
  section: PyqSection;
  maxMarks: number;
  current: number;
  minimum: number;
  target: number;
};

/** What a strategy asks of the student's days until the exam. */
export type PlanTime = {
  hoursNeeded: number;
  /** Study a day the hours need, after mocks and reviews take their share; 0 once the exam date has passed. */
  minutesPerDay: number;
  /** Whether that is a day a student can keep up (see MAX_DAILY_MINUTES). */
  fits: boolean;
  /** For "selective" that does not fit: the highest target that would. */
  fittingPercentile: number | null;
};

export type PlanConfidence = "rough" | "good" | "sharp";

/** How much of the paper the plan's chapters cover, for the chapter picker's meter and the plan's own line. */
export type GoalCoverage = {
  basis: CoverageBasis;
  need: CoverageNeed;
  /** Questions a paper the plan's current chapters cover (with strong and daily topics). */
  count: CoverageCount;
  /** The "best chapters" list: what the picker starts from and "Back to suggested" returns to. */
  suggested: string[];
};

export type GoalPlan = {
  targetPercentile: number;
  strategy: PlanStrategy;
  examDate: string;
  targetMarks: number;
  maxMarks: number;
  currentMarks: number;
  /** "tests": every section from a recent timed result; "practice": partly or wholly estimated from practice. */
  currentSource: "tests" | "practice" | "none";
  /** The newest test's total when every section has one; "Now" counts lower until more tests agree. */
  latestMarks: number | null;
  /** currentMarks and latestMarks as estimated percentiles: the student's own language. */
  nowPercentile: number;
  /** Where "now" likely lies, low to high: one number would claim more precision than a test or two give. */
  nowPercentileRange: [number, number];
  latestPercentile: number | null;
  /** Recent tests in the section with the fewest (0–3). */
  fewestTests: number;
  /** Set when the counted marks already reach the target: what they stand for, and higher targets to offer. */
  aboveTarget: { percentile: number; suggestions: number[] } | null;
  /**
   * What this plan's Focus topics can get the student to, made reliable: whether that reaches the target and clears
   * every section's minimum, the marks and the goal it supports, the sections left short, and the goal every topic supports.
   */
  reach: { reachable: boolean; marks: number; percentile: number; short: PyqSection[]; bestPercentile: number };
  sections: SectionGoal[];
  topics: TopicPlan[];
  coverage: GoalCoverage;
  time: PlanTime;
  /** Both strategies' time, so the choice can be made with numbers. */
  strategyTimes: Record<PlanStrategy, PlanTime>;
  daysLeft: number;
  phase: "build" | "sharpen" | "mock";
  confidence: PlanConfidence;
  /** The percentile→marks curve is modelled until official tables are added; the UI says so. */
  estimated: boolean;
};

export type UpNextKind = "review" | "learn" | "revise" | "continue" | "drill" | "timed" | "rc" | "dilr" | "mock" | "sectional";

export const LEARNING_MODES = ["learned", "known", "revised"] as const;
/** learned: finished the plan's lessons; known: said they already know it; revised: went back over it after a bad set. */
export type LearningMode = (typeof LEARNING_MODES)[number];

/** When the student learned, claimed or revised each topic, by topic key (ISO times). */
export type TopicLearning = Record<string, Partial<Record<LearningMode, string>>>;

/** One page of a topic's learn steps: its lesson page or a worked example. */
export type LearnStepLink = { title: string; href: string };

/** One thing to do, in order: the student works down the list for as long as they have, today or any day. */
export type UpNextItem = {
  kind: UpNextKind;
  topicKey: string | null;
  title: string;
  why: string;
  href: string;
  /** For a drill: the practice set to count answers in (null: any, for past-paper questions spread over papers), and how many make it done. */
  drill?: { setKey: string | null; questions: number };
  /** For a learn or revise item: the steps to walk, what marks them done, and the practice that follows. */
  learn?: { topicKey: string; mode: Extract<LearningMode, "learned" | "revised">; steps: LearnStepLink[]; then: UpNextItem | null };
};

/**
 * A question first answered wrong, coming back on a schedule: box 0–3 waits 1, 3, 7 or 21 days after the last
 * attempt. A right re-try moves it up a box, a wrong one sends it back to box 0; right in the last box retires it.
 */
export type ReviewCard = {
  qid: string;
  /** Where it was first met, which says how to show it again. */
  source: ReviewableSource;
  setKey: string;
  qNum: number | null;
  topicKey: string | null;
  section: PyqSection;
  difficulty: number;
  box: number;
  /** IST date it is due on. */
  dueOn: string;
  /** Re-tries so far; the next one is logged as `review:<qid>:<retries + 1>`. */
  retries: number;
  /** When it was last attempted (the first answer or the latest re-try). */
  lastAt: string;
};

/** The student's estimated marks over time against the path to the target. */
export type ProgressTrack = {
  /** When the plan started, and the marks it counted the student at then. */
  start: string;
  startMarks: number;
  /** The path reaches the target here, leaving the last weeks for mocks. */
  pathEnd: string;
  /** Estimated marks at the end of each week since the start, and today. */
  history: { date: string; marks: number }[];
  /** Where the path says the student should be today. */
  expectedNow: number;
};

/** One starting sectional: done with its score, or the test to take. */
export type BaselineSection = {
  section: PyqSection;
  /** The result, once taken (a sectional or a full mock's section). */
  result: SectionEvidence | null;
  /** The sectional to take: one section of a recent past paper the student has not seen. */
  href: string | null;
  paperLabel: string | null;
};

export type Baseline = { sections: BaselineSection[]; complete: boolean };

/** Where the student is in the plan, for the one-line card on other pages. */
export type NextStepState = "setup" | "baseline" | "strategy" | "ready";

export type NextStep = {
  state: NextStepState;
  /** The one thing to do now: the next sectional, or the first Up next item. */
  item: UpNextItem | null;
  goalPercentile: number | null;
  nowPercentile: number | null;
  /** "On track", "5 behind" or "6 ahead", once the plan is running. */
  status: string | null;
  /** Sectionals done, while they are the step. */
  testsDone: number;
};

/** What the student has done today, from the log: shown so finished work is visibly ticked off. */
export type DoneToday = {
  topics: { key: string; name: string; answered: number; correct: number }[];
  /** Timed sittings taken today: sectionals and full mocks. */
  tests: number;
  /** Re-tries answered today. */
  reviews: number;
};

export type MyPlanResponse = {
  settings: PlanSettings | null;
  learner: LearnerState;
  baseline: Baseline;
  /** Built once the target is set; shown in full once the baseline is complete and a strategy chosen. */
  goal: GoalPlan | null;
  upNext: UpNextItem[];
  progress: ProgressTrack | null;
  startingMockHref: string | null;
  doneToday: DoneToday;
};
