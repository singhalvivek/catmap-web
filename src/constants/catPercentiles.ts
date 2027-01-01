// catPercentiles — score→percentile estimation for CAT mock attempts (none for an XAT paper)
//
// Real CAT papers have published official score→percentile tables per year/slot; when we hold
// one for a paper it is used directly ("published"). Until those tables are filled in, every
// paper falls back to a shared modelled curve shown as a band labelled "estimated". No model
// call — a static monotonic curve with linear interpolation. The curve is CAT's: an XAT paper gets
// no percentile rather than a CAT-shaped guess.

import type { PercentileSource } from "@/app/cat-prep/models/analysis";
import { getPyqPaper, pyqExamOf } from "./pyqPapers";

type Anchor = [fraction: number, percentile: number];

// Shared modelled curve: fraction of the maximum score → overall percentile. Shaped like CAT's
// harsh scaling (a little raw score buys a lot of percentile high up). Replace per-paper with
// official data in PUBLISHED below as it is sourced.
const MODELLED_CURVE: Anchor[] = [
  [0, 10],
  [0.05, 35],
  [0.1, 55],
  [0.15, 68],
  [0.2, 78],
  [0.25, 84],
  [0.3, 88],
  [0.35, 91],
  [0.4, 93.5],
  [0.5, 96.5],
  [0.6, 98.3],
  [0.7, 99.2],
  [0.8, 99.7],
  [1, 99.95],
];

// Published official tables keyed by paperSlug go here as they are sourced (currently none,
// so every paper uses the modelled curve). Each is its own fraction→percentile anchor list.
const PUBLISHED: Record<string, Anchor[]> = {};

function interpolate(anchors: Anchor[], fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction));
  for (let i = 1; i < anchors.length; i++) {
    const [f0, p0] = anchors[i - 1];
    const [f1, p1] = anchors[i];
    if (f <= f1) {
      const t = f1 === f0 ? 0 : (f - f0) / (f1 - f0);
      return p0 + t * (p1 - p0);
    }
  }
  return anchors[anchors.length - 1][1];
}

export type PercentileEstimate = {
  value: number | null;
  band: [number, number] | null;
  source: PercentileSource;
};

const NO_PERCENTILE: PercentileEstimate = { value: null, band: null, source: "none" };

// Estimates the percentile for a (net) score out of a maximum, for a CAT paper. Published when a
// table exists for the paper, modelled otherwise. The band widens the uncertainty for the
// modelled case; published is reported tight.
export function estimatePercentile(
  paperSlug: string,
  score: number,
  maxScore: number
): PercentileEstimate {
  if (maxScore <= 0) return NO_PERCENTILE;
  const paper = getPyqPaper(paperSlug);
  if (paper && pyqExamOf(paper) !== "CAT") return NO_PERCENTILE;
  const fraction = score / maxScore;

  const published = PUBLISHED[paperSlug];
  const anchors = published ?? MODELLED_CURVE;
  const value = Math.round(interpolate(anchors, fraction) * 10) / 10;

  const spread = published ? 0.4 : 1.5;
  const band: [number, number] = [
    Math.max(0, Math.round((value - spread) * 10) / 10),
    Math.min(99.99, Math.round((value + spread) * 10) / 10),
  ];
  return { value, band, source: published ? "published" : "modelled" };
}
