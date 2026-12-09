// analysisSample — a representative CAT-2024-Slot-1 attempt for the analysis preview page.
//
// Illustrative inputs only. The preview runs these through the real deriveAttemptAnalysis engine,
// so the page shows genuine engine + component output, just fed sample data rather than a real
// stored attempt.

import type { AnalysisInput, AnalysisQuestionInput, DifficultyBand } from "@/app/cat-prep/models/analysis";

export const SAMPLE_PAPER_SLUG = "cat-2024-slot-1-question-paper-solved";

const PEER: Record<Exclude<DifficultyBand, "Unknown">, { acc: number; avg: number }> = {
  Easy: { acc: 0.78, avg: 95 },
  Medium: { acc: 0.52, avg: 125 },
  Hard: { acc: 0.28, avg: 165 },
};

type Outcome = "correct" | "wrong" | "skip";

// Time shaped to spread the time-vs-accuracy quadrant: correct mostly within benchmark (a third
// pushed over), wrong on medium/hard pushed over (slow-wrong), easy-wrong left quick.
function timeFor(difficulty: Exclude<DifficultyBand, "Unknown">, outcome: Outcome, i: number): number {
  const avg = PEER[difficulty].avg;
  if (outcome === "skip") return i % 2 === 0 ? 12 : 0;
  if (outcome === "correct") return i % 3 === 0 ? Math.round(avg * 1.4) : Math.round(avg * 0.7);
  if (difficulty === "Easy") return Math.round(avg * 0.6); // quick-wrong
  return Math.round(avg * 1.6); // slow-wrong
}

function build(section: string, topics: string[], plan: Array<[DifficultyBand & Exclude<DifficultyBand, "Unknown">, Outcome, number, "mcq" | "tita"]>): AnalysisQuestionInput[] {
  const out: AnalysisQuestionInput[] = [];
  let t = 0;
  let i = 0;
  for (const [difficulty, outcome, count, type] of plan) {
    for (let k = 0; k < count; k++) {
      const topic = topics[t % topics.length];
      t++;
      i++;
      const given = outcome === "skip" ? null : outcome === "correct" ? 1 : 0;
      const correct = outcome === "correct";
      const marks = outcome === "correct" ? 3 : outcome === "wrong" ? (type === "mcq" ? -1 : 0) : 0;
      const peer = PEER[difficulty];
      out.push({
        questionId: `${section}-${i}`,
        section,
        type,
        topic,
        given,
        correct,
        marks,
        timeSpentSeconds: timeFor(difficulty, outcome, i),
        stats: { difficulty, crowdAccuracy: peer.acc, attemptRate: 0.7, avgTimeSec: peer.avg, n: 318, source: "ours" },
      });
    }
  }
  return out;
}

const VARC = build("VARC", ["Reading Comprehension", "Para Summary", "Para Jumbles", "Odd One Out"], [
  ["Easy", "correct", 6, "mcq"], ["Easy", "wrong", 1, "mcq"], ["Easy", "skip", 1, "mcq"],
  ["Medium", "correct", 6, "mcq"], ["Medium", "wrong", 3, "mcq"], ["Medium", "skip", 2, "mcq"],
  ["Hard", "correct", 2, "mcq"], ["Hard", "wrong", 1, "mcq"], ["Hard", "skip", 2, "mcq"],
]);

const DILR = build("DILR", ["DI — Charts", "LR — Arrangements", "LR — Puzzles", "DI — Tables"], [
  ["Easy", "correct", 3, "mcq"], ["Easy", "skip", 1, "mcq"],
  ["Medium", "correct", 2, "mcq"], ["Medium", "wrong", 3, "tita"], ["Medium", "skip", 3, "mcq"],
  ["Hard", "correct", 1, "mcq"], ["Hard", "wrong", 2, "mcq"], ["Hard", "skip", 5, "mcq"],
]);

const QA = build("QA", ["Arithmetic", "Algebra", "Number System", "Geometry"], [
  ["Easy", "correct", 5, "mcq"], ["Easy", "wrong", 1, "mcq"], ["Easy", "skip", 1, "mcq"],
  ["Medium", "correct", 3, "mcq"], ["Medium", "wrong", 2, "tita"], ["Medium", "skip", 3, "mcq"],
  ["Hard", "correct", 1, "mcq"], ["Hard", "wrong", 2, "mcq"], ["Hard", "skip", 4, "mcq"],
]);

export function buildSampleAnalysisInput(): AnalysisInput {
  return {
    paperSlug: SAMPLE_PAPER_SLUG,
    totalTimeSeconds: 120 * 60,
    questions: [...VARC, ...DILR, ...QA],
  };
}
