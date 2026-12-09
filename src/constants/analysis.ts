// analysis — thresholds and bands for the mock-analysis engine (deterministic, no model)

import type { DifficultyBand } from "@/app/cat-prep/models/analysis";

// Bump when the derivation changes, so a stored attempt.analysis can be re-derived on read.
export const ANALYSIS_VERSION = 1;

// A question is "over-time" past this multiple of its benchmark, "too fast" below FAST_RATIO.
export const OVERTIME_RATIO = 1.5;
export const FAST_RATIO = 0.67;

// Difficulty bands derived from peer accuracy when a question has no explicit tag.
export const DIFF_EASY_MIN = 0.7; // crowd accuracy >= this → Easy
export const DIFF_HARD_MAX = 0.4; // crowd accuracy < this → Hard

// Fallback benchmark per question when no peer time exists (CAT has ~40 min / ~22 Q a section).
export const SECTION_TARGET_SECONDS = 100;

export function bandFromAccuracy(accuracy: number | null): DifficultyBand {
  if (accuracy == null) return "Unknown";
  if (accuracy >= DIFF_EASY_MIN) return "Easy";
  if (accuracy < DIFF_HARD_MAX) return "Hard";
  return "Medium";
}
