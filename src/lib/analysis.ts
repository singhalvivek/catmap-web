// analysis — pure derivation of an attempt's analysis from its graded questions.
//
// Deterministic: arithmetic, thresholds and a static percentile curve, no model call. The same
// function runs server-side (to store attempt.analysis on submit) and client-side (the Ideal-Net
// what-if), so both agree by construction. Decoupled from Mongo via AnalysisInput. Marks follow the
// paper's own scheme (mockScoring): CAT's per question, XAT's with its paper-wide unanswered penalty.

import type {
  AnalysisInput,
  AnalysisQuestionInput,
  AttemptAnalysis,
  DifficultyBand,
  DifficultyRow,
  IdealNet,
  MistakeClass,
  Quadrant,
  QuadrantSummary,
  QuestionAnalysis,
  SectionAnalysis,
  SelectionLabel,
  TimeLeak,
  TopicRow,
} from "@/app/cat-prep/models/analysis";
import {
  ANALYSIS_VERSION,
  FAST_RATIO,
  OVERTIME_RATIO,
  SECTION_TARGET_SECONDS,
  bandFromAccuracy,
} from "@/constants/analysis";
import { estimatePercentile } from "@/constants/catPercentiles";
import { mockSchemeForSlug, toHundredths, unansweredPenaltyMarks, type MockScheme } from "./mockScoring";

const QUADRANTS: Quadrant[] = ["quick_correct", "slow_correct", "quick_wrong", "slow_wrong"];
const BAND_ORDER: DifficultyBand[] = ["Easy", "Medium", "Hard", "Unknown"];

const round = (n: number, dp = 0): number => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};
const minutes = (sec: number): number => round(sec / 60, 1);

function analyseQuestion(q: AnalysisQuestionInput): QuestionAnalysis {
  const difficulty: DifficultyBand = q.stats?.difficulty ?? bandFromAccuracy(q.stats?.crowdAccuracy ?? null);
  const crowdAccuracy = q.stats?.crowdAccuracy ?? null;
  const benchmarkSec = q.stats?.avgTimeSec ?? SECTION_TARGET_SECONDS;
  const outcome: QuestionAnalysis["outcome"] = q.given === null ? "skipped" : q.correct ? "correct" : "wrong";

  const ratio = benchmarkSec > 0 ? q.timeSpentSeconds / benchmarkSec : 1;

  let quadrant: Quadrant | null = null;
  if (outcome === "correct") quadrant = ratio <= 1 ? "quick_correct" : "slow_correct";
  else if (outcome === "wrong") quadrant = ratio <= 1 ? "quick_wrong" : "slow_wrong";

  let selection: SelectionLabel;
  if (outcome === "correct") selection = "good";
  else if (outcome === "wrong") selection = difficulty === "Hard" ? "double_fault" : "unforced_error";
  else if (difficulty === "Easy") selection = "missed_easy";
  else if (difficulty === "Hard") selection = "well_left";
  else selection = "fair_skip";

  let mistake: MistakeClass | null = null;
  if (outcome === "wrong") {
    if (ratio > OVERTIME_RATIO) mistake = "time";
    else if (difficulty === "Hard") mistake = "conceptual";
    else if (ratio < FAST_RATIO) mistake = "silly";
    else mistake = "conceptual";
  } else if (selection === "missed_easy") {
    mistake = "selection";
  }

  return {
    questionId: q.questionId,
    section: q.section,
    topic: q.topic,
    type: q.type,
    outcome,
    marks: q.marks,
    timeSpentSeconds: q.timeSpentSeconds,
    benchmarkSec,
    difficulty,
    crowdAccuracy,
    quadrant,
    selection,
    mistake,
  };
}

function sectionRows(paperSlug: string, scheme: MockScheme, qs: QuestionAnalysis[]): SectionAnalysis[] {
  const order: string[] = [];
  const by = new Map<string, QuestionAnalysis[]>();
  for (const q of qs) {
    if (!by.has(q.section)) {
      by.set(q.section, []);
      order.push(q.section);
    }
    by.get(q.section)!.push(q);
  }
  return order.map((name) => {
    const list = by.get(name)!;
    const score = toHundredths(list.reduce((s, q) => s + q.marks, 0));
    const totalMarks = list.length * scheme.correct;
    return {
      name,
      score,
      totalMarks,
      correct: list.filter((q) => q.outcome === "correct").length,
      wrong: list.filter((q) => q.outcome === "wrong").length,
      blank: list.filter((q) => q.outcome === "skipped").length,
      percentile: estimatePercentile(paperSlug, score, totalMarks).value,
    };
  });
}

function quadrantSummaries(qs: QuestionAnalysis[]): QuadrantSummary[] {
  return QUADRANTS.map((quadrant) => {
    const list = qs.filter((q) => q.quadrant === quadrant);
    return {
      quadrant,
      count: list.length,
      marks: list.reduce((s, q) => s + q.marks, 0),
      minutes: minutes(list.reduce((s, q) => s + q.timeSpentSeconds, 0)),
    };
  });
}

function timeLeak(qs: QuestionAnalysis[], totalTimeSeconds: number): TimeLeak {
  let wrongSec = 0;
  let blankSec = 0;
  let overtimeSec = 0;
  let negativeSec = 0;
  for (const q of qs) {
    if (q.outcome === "wrong") {
      wrongSec += q.timeSpentSeconds;
      if (q.marks < 0) negativeSec += q.timeSpentSeconds;
    } else if (q.outcome === "skipped") {
      blankSec += q.timeSpentSeconds;
    } else {
      overtimeSec += Math.max(0, q.timeSpentSeconds - q.benchmarkSec);
    }
  }
  const productiveSec = Math.max(0, totalTimeSeconds - wrongSec - blankSec - overtimeSec);
  return { productiveSec, wrongSec, blankSec, overtimeSec, negativeSec, totalSec: totalTimeSeconds };
}

function difficultyRows(qs: QuestionAnalysis[]): DifficultyRow[] {
  return BAND_ORDER.flatMap((band) => {
    const list = qs.filter((q) => q.difficulty === band);
    if (list.length === 0) return [];
    const withAcc = list.filter((q) => q.crowdAccuracy !== null);
    const crowdAccuracy = withAcc.length
      ? withAcc.reduce((s, q) => s + (q.crowdAccuracy ?? 0), 0) / withAcc.length
      : null;
    return [
      {
        band,
        total: list.length,
        attempted: list.filter((q) => q.outcome !== "skipped").length,
        correct: list.filter((q) => q.outcome === "correct").length,
        crowdAccuracy,
      },
    ];
  });
}

function topicRows(qs: QuestionAnalysis[]): TopicRow[] {
  const by = new Map<string, QuestionAnalysis[]>();
  for (const q of qs) {
    if (!q.topic) continue;
    if (!by.has(q.topic)) by.set(q.topic, []);
    by.get(q.topic)!.push(q);
  }
  return [...by.entries()]
    .map(([topic, list]) => {
      const attempted = list.filter((q) => q.outcome !== "skipped").length;
      const correct = list.filter((q) => q.outcome === "correct").length;
      return {
        topic,
        total: list.length,
        attempted,
        correct,
        accuracy: attempted > 0 ? round((correct / attempted) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.accuracy - b.accuracy);
}

// Each gain is reckoned on its own, as the what-if toggles them one at a time: a skipped question
// can move the unanswered penalty (XAT), so skipping adds blanks and attempting removes them. The
// ideal is reckoned on both at once: the penalty only starts past a free allowance, so the two
// penalty changes do not add up to the change for the final blank count.
function idealNet(
  paperSlug: string,
  scheme: MockScheme,
  qs: QuestionAnalysis[],
  net: number,
  totalMarks: number
): IdealNet {
  const dfList = qs.filter((q) => q.selection === "double_fault" && q.marks < 0);
  const meList = qs.filter((q) => q.selection === "missed_easy");
  const blank = qs.filter((q) => q.outcome === "skipped").length;
  const penalty = unansweredPenaltyMarks(blank, scheme);
  const penaltyChange = (blanks: number) => unansweredPenaltyMarks(blanks, scheme) - penalty;
  // Skipping removes the negative, at the cost of any penalty for the extra blanks.
  const dfMarks = dfList.reduce((s, q) => s - q.marks, 0);
  const dfGain = toHundredths(dfMarks + penaltyChange(blank + dfList.length));
  // Attempting each would-be-correct easy question, and no longer paying for it as a blank.
  const meMarks = meList.length * scheme.correct;
  const meGain = toHundredths(meMarks + penaltyChange(blank - meList.length));
  const ideal = toHundredths(net + dfMarks + meMarks + penaltyChange(blank + dfList.length - meList.length));
  return {
    base: net,
    ideal,
    doubleFaults: { count: dfList.length, marksGain: dfGain },
    missedEasy: { count: meList.length, marksGain: meGain },
    basePercentile: estimatePercentile(paperSlug, net, totalMarks).value,
    idealPercentile: estimatePercentile(paperSlug, ideal, totalMarks).value,
  };
}

export function deriveAttemptAnalysis(input: AnalysisInput): AttemptAnalysis {
  const scheme = mockSchemeForSlug(input.paperSlug);
  const qs = input.questions.map(analyseQuestion);
  const total = qs.length;
  const totalMarks = total * scheme.correct;
  const correct = qs.filter((q) => q.outcome === "correct").length;
  const wrong = qs.filter((q) => q.outcome === "wrong").length;
  const blank = qs.filter((q) => q.outcome === "skipped").length;
  const attempted = correct + wrong;
  const unansweredPenalty = unansweredPenaltyMarks(blank, scheme);
  const net = toHundredths(qs.reduce((s, q) => s + q.marks, 0) + unansweredPenalty);

  const pct = estimatePercentile(input.paperSlug, net, totalMarks);
  const withStats = input.questions.filter((q) => q.stats).length;
  const sampleSizes = input.questions.map((q) => q.stats?.n ?? 0).filter((n) => n > 0);

  return {
    version: ANALYSIS_VERSION,
    paperSlug: input.paperSlug,
    net,
    totalMarks,
    ...(scheme.unansweredPenalty !== 0 && { unansweredPenalty }),
    total,
    attempted,
    correct,
    wrong,
    blank,
    accuracy: attempted > 0 ? round((correct / attempted) * 100) : 0,
    totalTimeSeconds: input.totalTimeSeconds,
    percentile: pct.value,
    percentileBand: pct.band,
    percentileSource: pct.source,
    sections: sectionRows(input.paperSlug, scheme, qs),
    quadrants: quadrantSummaries(qs),
    timeLeak: timeLeak(qs, input.totalTimeSeconds),
    difficulty: difficultyRows(qs),
    topics: topicRows(qs),
    idealNet: idealNet(input.paperSlug, scheme, qs, net, totalMarks),
    questions: qs,
    statsCoverage: {
      withStats,
      total,
      sampleSize: sampleSizes.length ? Math.max(...sampleSizes) : null,
    },
  };
}
