// plan — the personal plan's fixed numbers: the paper's shape, the planning thresholds and the onboarding choices
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_TOPIC_YEARS } from "./pyqTopics";
import type { PlanConfidence, PlanStrategy, TopicDecision, TopicLevel, TopicSpeed } from "@/app/cat-prep/models/learner";

/** DILR comes as about this many sets a paper (22 questions, so about 4.4 each). */
export const DILR_SETS_PER_PAPER = 5;

/** Questions per section in the current CAT pattern (2024–2025). Each is worth 3 marks. */
export const PAPER_QUESTIONS: Record<PyqSection, number> = { VARC: 24, DILR: 22, QA: 22 };
export const MARKS_PER_QUESTION = 3;

/** The exam years a topic's weight is counted over: the latest three, the current pattern. */
export const WEIGHT_YEARS_COUNT = 3;
/** Those years: the plan's tests and weights come from them, so worked examples never do. */
export const PLAN_WEIGHT_YEARS = PYQ_TOPIC_YEARS.slice(0, WEIGHT_YEARS_COUNT);

/** The practice bank's difficulty bands and the step each sits at on the Rasch scale (before the cohort calibration). */
export const BAND_DIFFICULTY = { Easy: -1, Medium: 0, "Medium-Hard": 0.5, Hard: 1 } as const;
export type DifficultyBand = keyof typeof BAND_DIFFICULTY;

/** Below this many marks a topic's gain reads as nothing: its reason talks about keeping the topic, not about marks. */
export const NEGLIGIBLE_GAIN = 0.1;

/** Chance of a medium question once a topic counts as reliable. */
export const RELIABLE_P = 0.8;
/** Chance of a medium question that counts as starting from scratch, for scaling a topic's hours. */
export const SCRATCH_P = 0.3;
/** Smallest share of a topic's hours still needed when the student is close to reliable. */
export const MIN_HOURS_SHARE = 0.25;
/**
 * Share of a topic's hours that is a first pass through it, the same for everyone; the rest scales with how far the
 * student is from reliable. Without it, gain and hours both scaled with the gap and ability never changed the order.
 */
export const FIRST_PASS_SHARE = 0.4;
/** A slow topic's marks are scaled by benchmark ÷ the student's pace, but never below this share. */
export const MIN_SPEED_FACTOR = 0.6;
/**
 * A question's pace in a timed section, in seconds: 40 minutes over the section's questions, with DILR's set reading
 * spread over its questions. Against these, "slow" and "careless" are judged (OVERTIME_RATIO, FAST_RATIO).
 */
export const SECTION_PACE_SECONDS: Record<PyqSection, number> = { VARC: 100, DILR: 150, QA: 110 };
/** How far beyond "from scratch" a topic's hours may grow for a student well below it (1 = capped at scratch). */
export const MAX_GAP_SHARE = 2;
/** A smaller goal that would fit is offered only this many percentile points below the student's own. */
export const MAX_FIT_DROP = 10;

/** Question difficulties a typical paper spreads over, on the Rasch scale; CAT leans hard. */
export const PAPER_DIFFICULTIES = [-1, 0, 1, 2];

/** Aim this much above the target, because papers and slots vary. */
export const TARGET_BUFFER = 0.1;
/** A section's minimum, as a share of the overall target fraction, so no section is left near zero. */
export const SECTION_MIN_SHARE = 0.6;

/** Share of daily time the topic plan may use; the rest goes to mocks and reviews. */
export const STUDY_SHARE = 0.7;
/** The least topic work a week the Focus list holds until the mock phase, so a close target still builds the base. */
export const MIN_WEEKLY_TOPIC_HOURS = 2;
/** Topics offered as Bonus after the Must list, whatever the spare time. */
export const BONUS_COUNT = 3;

/** Days left at which the plan changes phase. */
export const SHARPEN_FROM_DAYS = 120;
export const MOCK_FROM_DAYS = 45;

/** A mock this recent is the plan's best evidence of where the student stands. */
export const MOCK_FRESH_DAYS = 60;
export const SHARP_MOCK_DAYS = 30;

/** A section's level is the average of this many recent timed results, so one good or bad day does not set the plan. */
export const RECENT_TESTS = 3;
/**
 * How much a section score swings from one test to the next, as a share of the section's marks (about ±7 of 72).
 * The plan counts a section at its average less this swing divided by √tests: one test is counted well below its
 * score, three tests much closer to their average.
 */
export const SCORE_SWING_SHARE = 0.1;
/** However few the tests, a section is counted at no less than this share of their average. */
export const MIN_COUNTED_SHARE = 0.75;
/** The most practice since a section's latest test may move it, as a share of the section's marks (about ±10 of 72). */
export const PRACTICE_SHIFT_CAP = 0.15;
/**
 * How strongly practice since a test is held to "no change": about this much information (≈20 answers at even odds)
 * before the surprises count at half their face value.
 */
export const PRACTICE_SHIFT_PRIOR_PRECISION = 5;
/** The first practice answers after a test that set the student's own baseline on the practice band scale. */
export const PRACTICE_SHIFT_ANCHOR_ANSWERS = 12;
/** Tests in every section before the plan calls itself sharp. */
export const SHARP_TESTS_PER_SECTION = 2;
/** Higher targets offered when the student's recent tests are already above theirs. */
export const TARGET_STEPS = [85, 90, 92.5, 95, 97, 98, 99, 99.5, 99.8, 99.9];
/** Answers in the log after which the plan is no longer a rough guess. */
export const GOOD_CONFIDENCE_ANSWERS = 60;
/** Answers below which practice alone does not say where the student stands. */
export const MIN_ANSWERS_FOR_ESTIMATE = 30;

export const TARGET_PERCENTILE_MIN = 50;
export const TARGET_PERCENTILE_MAX = 99.9;

/** The plan works out the daily time it needs instead of asking; these bound it and round it. */
export const MIN_DAILY_MINUTES = 30;
/** More than this a day is not a plan most students can keep, so a bigger plan is called too big. */
export const MAX_DAILY_MINUTES = 180;
export const MINUTES_STEP = 15;

export const STRATEGY_LABEL: Record<PlanStrategy, { title: string; detail: string }> = {
  selective: { title: "Score from my best chapters", detail: "Only the chapters that get me to my target. The rest wait until later." },
  everything: { title: "Prepare everything", detail: "Every topic, the best-value ones first." },
  custom: { title: "My own chapters", detail: "I choose the chapters; the plan tells me how much of the paper they cover and when it's enough." },
};

/** The chapter picker is the plan page with this search param, so a phone's Back button closes it. */
export const PICKER_PARAM = "edit";
export const PICKER_VALUE = "chapters";

/** Minutes the Today plan budgets per item. A sectional is one CAT section's 40 minutes. */
export const MINUTES_PER = { qaQuestion: 3, vaQuestion: 2.5, rcPassage: 12, dilrSet: 15, mock: 120, sectional: 40 } as const;

/** Questions in one drill block on the Today plan. */
export const DRILL_QUESTIONS = 5;
/** Questions in a typical DILR set, the target for a past-paper set drill. */
export const DILR_SET_QUESTIONS = 4;

/** A topic's pace in plain words, beside its level. */
export const SPEED_LABEL: Record<NonNullable<TopicSpeed>, string> = {
  slow: "right, but slow",
  careless: "fast, often wrong",
};

export const LEVEL_LABEL: Record<TopicLevel, string> = {
  not_started: "No practice yet",
  just_started: "Few answers yet",
  weak: "Weak",
  getting_there: "Getting there",
  strong: "Strong",
};

/** Plain words for each topic's place: what to work on now, what to add if there is time, what to leave, what is already strong. */
export const DECISION_LABEL: Record<TopicDecision, string> = { must: "Focus", bonus: "If time", skip: "Later", done: "Strong" };
export const DECISION_ORDER: TopicDecision[] = ["must", "bonus", "done", "skip"];

export const CONFIDENCE_LABEL: Record<PlanConfidence, string> = { rough: "rough", good: "good", sharp: "sharp" };
