// analysis.test — the pure attempt-analysis derivation
import { describe, it, expect } from "vitest";
import { deriveAttemptAnalysis } from "@/lib/analysis";
import type { AnalysisInput, QuestionStats } from "@/app/cat-prep/models/analysis";
import { SECTION_TARGET_SECONDS } from "@/constants/analysis";

const stats = (
  difficulty: QuestionStats["difficulty"],
  crowdAccuracy: number,
  avgTimeSec: number
): QuestionStats => ({ difficulty, crowdAccuracy, attemptRate: 0.8, avgTimeSec, n: 300, source: "ours" });

const SAMPLE: AnalysisInput = {
  paperSlug: "cat-2024-slot-1-question-paper-solved",
  totalTimeSeconds: 900,
  questions: [
    { questionId: "q1", section: "QA", type: "mcq", topic: "Arithmetic", given: 1, correct: true, marks: 3, timeSpentSeconds: 60, stats: stats("Easy", 0.74, 110) },
    { questionId: "q2", section: "QA", type: "mcq", topic: "Algebra", given: 0, correct: false, marks: -1, timeSpentSeconds: 235, stats: stats("Hard", 0.22, 140) },
    { questionId: "q3", section: "VARC", type: "mcq", topic: "Reading Comp.", given: null, correct: false, marks: 0, timeSpentSeconds: 0, stats: stats("Easy", 0.74, 130) },
    { questionId: "q4", section: "QA", type: "tita", topic: "Number System", given: 24, correct: true, marks: 3, timeSpentSeconds: 150, stats: stats("Medium", 0.5, 150) },
    { questionId: "q5", section: "DILR", type: "mcq", topic: "LR — Arrangements", given: 2, correct: false, marks: -1, timeSpentSeconds: 320, stats: stats("Hard", 0.19, 180) },
  ],
};

describe("deriveAttemptAnalysis", () => {
  const a = deriveAttemptAnalysis(SAMPLE);

  it("totals the attempt correctly", () => {
    expect(a.net).toBe(4);
    expect(a.totalMarks).toBe(15);
    expect([a.correct, a.wrong, a.blank, a.attempted]).toEqual([2, 2, 1, 4]);
    expect(a.accuracy).toBe(50);
  });

  it("classifies quadrants by time vs benchmark and outcome", () => {
    const byQ = Object.fromEntries(a.quadrants.map((q) => [q.quadrant, q]));
    expect(byQ.quick_correct.count).toBe(2); // q1 (60<110), q4 (150<=150)
    expect(byQ.slow_wrong.count).toBe(2); // q2 (235>140), q5 (320>180)
    expect(byQ.slow_wrong.marks).toBe(-2);
  });

  it("labels selection and mistake class", () => {
    const q2 = a.questions.find((q) => q.questionId === "q2")!;
    expect(q2.selection).toBe("double_fault");
    expect(q2.mistake).toBe("time"); // 235/140 = 1.68 > 1.5
    const q3 = a.questions.find((q) => q.questionId === "q3")!;
    expect(q3.selection).toBe("missed_easy");
    expect(q3.mistake).toBe("selection");
  });

  it("computes the Ideal-Net what-if", () => {
    expect(a.idealNet.doubleFaults).toEqual({ count: 2, marksGain: 2 });
    expect(a.idealNet.missedEasy).toEqual({ count: 1, marksGain: 3 });
    expect(a.idealNet.ideal).toBe(9); // 4 + 2 + 3
    expect(a.idealNet.idealPercentile).toBeGreaterThan(a.idealNet.basePercentile ?? 0);
  });

  it("measures the time leak", () => {
    expect(a.timeLeak.wrongSec).toBe(555);
    expect(a.timeLeak.negativeSec).toBe(555);
    expect(a.timeLeak.productiveSec).toBe(345);
  });

  it("breaks accuracy down by difficulty band", () => {
    const easy = a.difficulty.find((d) => d.band === "Easy")!;
    expect([easy.total, easy.attempted, easy.correct]).toEqual([2, 1, 1]);
    expect(easy.crowdAccuracy).toBeCloseTo(0.74, 2);
  });

  it("reports a modelled percentile band when no published table exists", () => {
    expect(a.percentileSource).toBe("modelled");
    expect(a.percentileBand).not.toBeNull();
  });
});

describe("deriveAttemptAnalysis cold-start (no stats)", () => {
  const a = deriveAttemptAnalysis({
    paperSlug: "cat-2024-slot-1-question-paper-solved",
    totalTimeSeconds: 200,
    questions: [
      { questionId: "n1", section: "QA", type: "mcq", topic: null, given: null, correct: false, marks: 0, timeSpentSeconds: 0 },
    ],
  });

  it("falls back to Unknown difficulty and the section target benchmark", () => {
    const q = a.questions[0];
    expect(q.difficulty).toBe("Unknown");
    expect(q.benchmarkSec).toBe(SECTION_TARGET_SECONDS);
    expect(q.selection).toBe("fair_skip");
    expect(a.statsCoverage).toEqual({ withStats: 0, total: 1, sampleSize: null });
  });
});

describe("deriveAttemptAnalysis on an XAT paper", () => {
  // XAT 2024: +1 / −0.25, and −0.10 for each unanswered question beyond 8 across the paper.
  const blanks = Array.from({ length: 9 }, (_, i) => ({
    questionId: `b${i + 1}`, section: "QADI", type: "mcq" as const, topic: null, given: null, correct: false, marks: 0, timeSpentSeconds: 0,
  }));
  const a = deriveAttemptAnalysis({
    paperSlug: "xat-2024-question-paper-solved",
    totalTimeSeconds: 600,
    questions: [
      { questionId: "x1", section: "VALR", type: "mcq", topic: null, given: 1, correct: true, marks: 1, timeSpentSeconds: 60, stats: stats("Easy", 0.8, 90) },
      { questionId: "x2", section: "DM", type: "mcq", topic: null, given: 0, correct: false, marks: -0.25, timeSpentSeconds: 120, stats: stats("Hard", 0.2, 90) },
      { questionId: "x3", section: "QADI", type: "mcq", topic: null, given: null, correct: false, marks: 0, timeSpentSeconds: 0, stats: stats("Easy", 0.8, 90) },
      ...blanks,
    ],
  });

  it("marks out of 1 a question and takes the unanswered penalty off the net", () => {
    expect(a.totalMarks).toBe(12);
    expect(a.blank).toBe(10);
    expect(a.unansweredPenalty).toBe(-0.2);
    expect(a.net).toBe(0.55); // 1 − 0.25 − 0.2
    expect(a.sections.map((s) => [s.name, s.score, s.totalMarks])).toEqual([["VALR", 1, 1], ["DM", -0.25, 1], ["QADI", 0, 10]]);
  });

  it("shows no percentile: the curve is CAT's", () => {
    expect(a.percentile).toBeNull();
    expect(a.percentileSource).toBe("none");
    expect(a.sections.every((s) => s.percentile === null)).toBe(true);
    expect(a.idealNet.idealPercentile).toBeNull();
  });

  it("counts the penalty a skip adds or an attempt saves in the what-if", () => {
    expect(a.idealNet.doubleFaults).toEqual({ count: 1, marksGain: 0.15 }); // +0.25, then an 11th blank at −0.10
    expect(a.idealNet.missedEasy).toEqual({ count: 1, marksGain: 1.1 }); // +1, and a blank fewer to pay for
    expect(a.idealNet.ideal).toBe(1.8);
  });

  it("reckons the ideal on both fixes at once, where the penalty stops at the free allowance", () => {
    // 9 blanks (3 of them missed-easy) and 2 double-faults: fixing both leaves 8 blanks, so no penalty.
    const hardWrong = (id: string) => ({
      questionId: id, section: "DM", type: "mcq" as const, topic: null, given: 0, correct: false, marks: -0.25, timeSpentSeconds: 120, stats: stats("Hard", 0.2, 90),
    });
    const easyBlank = (id: string) => ({
      questionId: id, section: "QADI", type: "mcq" as const, topic: null, given: null, correct: false, marks: 0, timeSpentSeconds: 0, stats: stats("Easy", 0.8, 90),
    });
    const b = deriveAttemptAnalysis({
      paperSlug: "xat-2024-question-paper-solved",
      totalTimeSeconds: 600,
      questions: [hardWrong("d1"), hardWrong("d2"), easyBlank("e1"), easyBlank("e2"), easyBlank("e3"), ...blanks.slice(0, 6)],
    });
    expect(b.net).toBe(-0.6); // −0.5, and −0.10 for the 9th blank
    expect(b.idealNet.doubleFaults.marksGain).toBe(0.3); // +0.5, then 11 blanks at −0.30
    expect(b.idealNet.missedEasy.marksGain).toBe(3.1); // +3, and 6 blanks cost nothing
    expect(b.idealNet.ideal).toBe(3); // −0.6 + 0.5 + 3 + 0.1: not −0.6 + 0.3 + 3.1
  });

  it("leaves the penalty off a CAT analysis", () => {
    expect(deriveAttemptAnalysis(SAMPLE).unansweredPenalty).toBeUndefined();
  });
});
