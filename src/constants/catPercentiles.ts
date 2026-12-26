// catPercentiles — score→percentile estimation for mock attempts
//
// Real CAT papers have published official score→percentile tables per year/slot; when we hold
// one for a paper it is used directly ("published"). Until those tables are filled in, every
// paper falls back to a shared modelled curve shown as a band labelled "estimated". No model
// call — a static monotonic curve with linear interpolation.

import type { PercentileSource } from "@/app/cat-prep/models/analysis";

type Anchor = [fraction: number, percentile: number];

// Shared modelled curve: overall marks in the current 68-question, 204-mark paper → overall percentile.
// Built from coaching institutes' CAT 2024–2025 score-vs-percentile estimates (Career Launcher, IMS and
// iQuanta as reported by Careers360, Cracku, CollegeDekho); IIMs publish no official table. Sources agree
// within a few marks: 99 ≈ 84–88, 98 ≈ 75, 95 ≈ 62–67, 90 ≈ 51–55, 85 ≈ 45, 80 ≈ 40. Stored as a
// fraction of the maximum so it also reads papers of another size. Replace per paper in PUBLISHED below
// as official data is sourced.
const CURVE_MAX_MARKS = 204;
const MARKS_TO_PERCENTILE: [marks: number, percentile: number][] = [
  [0, 0],
  [10, 30],
  [19, 50],
  [27, 65],
  [31, 70],
  [35, 75],
  [40, 80],
  [45, 85],
  [53, 90],
  [64, 95],
  [70, 97],
  [75, 98],
  [86, 99],
  [96, 99.5],
  [105, 99.8],
  [115, 99.95],
  [CURVE_MAX_MARKS, 100],
];
const MODELLED_CURVE: Anchor[] = MARKS_TO_PERCENTILE.map(([marks, percentile]) => [marks / CURVE_MAX_MARKS, percentile]);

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

/**
 * The inverse of the modelled curve: the fraction of the maximum score that a percentile needs. Used by
 * the personal plan to turn a target percentile into marks, so both directions share one curve.
 */
export function fractionForPercentile(percentile: number): number {
  // The curve is monotonic, so swapping its axes and interpolating again inverts it.
  const swapped = MODELLED_CURVE.map(([f, p]): Anchor => [p / 100, f * 100]);
  return Math.max(0, interpolate(swapped, percentile / 100) / 100);
}

export type PercentileEstimate = {
  value: number | null;
  band: [number, number] | null;
  source: PercentileSource;
};

// Estimates the percentile for a (net) score out of a maximum, for a paper. Published when a
// table exists for the paper, modelled otherwise. The band widens the uncertainty for the
// modelled case; published is reported tight.
export function estimatePercentile(
  paperSlug: string,
  score: number,
  maxScore: number
): PercentileEstimate {
  if (maxScore <= 0) return { value: null, band: null, source: "none" };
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
