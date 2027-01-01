// analysis — types for the post-attempt analysis derived from a graded mock attempt

import type { QuestionType } from "./dailyChallenge";

export type DifficultyBand = "Easy" | "Medium" | "Hard" | "Unknown";

export type Quadrant = "quick_correct" | "slow_correct" | "quick_wrong" | "slow_wrong";

export type SelectionLabel =
  | "good" // correct attempt
  | "unforced_error" // wrong on an easy/medium question
  | "double_fault" // wrong on a hard/low-odds question — time sink plus negative
  | "missed_easy" // skipped a high-odds question you'd likely have got
  | "fair_skip" // skipped a medium/unknown question
  | "well_left"; // skipped a hard/low-odds question — good discipline

export type MistakeClass = "silly" | "conceptual" | "time" | "selection";

export type PercentileSource = "published" | "modelled" | "none";

// Per-question crowd signal. `source` records where the numbers came from so a cold-start
// (no takers yet) degrades to the section target rather than showing a fake number.
export type QuestionStats = {
  crowdAccuracy: number | null; // 0..1 — fraction of takers who got it right
  attemptRate: number | null; // 0..1
  avgTimeSec: number | null; // peer average solve time
  difficulty: DifficultyBand;
  n: number; // sample size behind the numbers
  source: "cl" | "ours" | "cracku";
};

export type QuestionAnalysis = {
  questionId: string;
  section: string;
  topic: string | null;
  type: QuestionType;
  outcome: "correct" | "wrong" | "skipped";
  marks: number;
  timeSpentSeconds: number;
  benchmarkSec: number; // peer average, or the section target when no peer data
  difficulty: DifficultyBand;
  crowdAccuracy: number | null;
  quadrant: Quadrant | null; // null when skipped
  selection: SelectionLabel;
  mistake: MistakeClass | null; // set for wrong answers and missed-easy skips
};

export type QuadrantSummary = {
  quadrant: Quadrant;
  count: number;
  marks: number;
  minutes: number;
};

export type DifficultyRow = {
  band: DifficultyBand;
  total: number;
  attempted: number;
  correct: number;
  crowdAccuracy: number | null; // mean peer accuracy for the band, 0..1
};

export type TopicRow = {
  topic: string;
  total: number;
  attempted: number;
  correct: number;
  accuracy: number; // 0..100 of attempted
};

export type SectionAnalysis = {
  name: string;
  score: number;
  totalMarks: number;
  correct: number;
  wrong: number;
  blank: number;
  percentile: number | null;
};

export type TimeLeak = {
  productiveSec: number;
  wrongSec: number; // time spent on wrong answers
  blankSec: number; // time spent on questions left blank
  overtimeSec: number; // time over benchmark on correct answers
  negativeSec: number; // subset of wrongSec spent earning negative marks (MCQ)
  totalSec: number;
};

export type IdealNet = {
  base: number;
  ideal: number;
  doubleFaults: { count: number; marksGain: number };
  missedEasy: { count: number; marksGain: number };
  basePercentile: number | null;
  idealPercentile: number | null;
};

export type AttemptAnalysis = {
  version: number;
  paperSlug: string;
  net: number;
  totalMarks: number;
  /**
   * Zero or negative, already in `net`: XAT's deduction for unanswered questions beyond its free
   * allowance. Absent for CAT, whose skips are free.
   */
  unansweredPenalty?: number;
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  blank: number;
  accuracy: number; // 0..100 of attempted
  totalTimeSeconds: number;
  percentile: number | null;
  percentileBand: [number, number] | null;
  percentileSource: PercentileSource;
  sections: SectionAnalysis[];
  quadrants: QuadrantSummary[];
  timeLeak: TimeLeak;
  difficulty: DifficultyRow[];
  topics: TopicRow[];
  idealNet: IdealNet;
  questions: QuestionAnalysis[];
  statsCoverage: { withStats: number; total: number; sampleSize: number | null };
};

// One point in a user's mock history, read from each attempt's stored analysis block.
export type MockTrendPoint = {
  paperSlug: string;
  completedAt: string; // ISO
  net: number;
  totalMarks: number;
  accuracy: number;
  percentile: number | null;
  wastePct: number;
  totalTimeSeconds: number;
  attempted: number;
  avgSecPerQ: number; // total time / questions attempted
  sections: { name: string; accuracy: number }[]; // per-section accuracy %
};

// The normalized input the pure deriver consumes — decoupled from how the attempt is stored,
// so it can be built from a graded Mongo attempt or from sample data in a test or preview.
export type AnalysisQuestionInput = {
  questionId: string;
  section: string;
  type: QuestionType;
  topic: string | null;
  given: number | null;
  correct: boolean;
  marks: number;
  timeSpentSeconds: number;
  stats?: QuestionStats;
};

export type AnalysisInput = {
  paperSlug: string;
  totalTimeSeconds: number;
  questions: AnalysisQuestionInput[];
};
