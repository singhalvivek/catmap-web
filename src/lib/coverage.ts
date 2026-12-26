// coverage — pure: how many questions a paper a student's chapters must cover for a target percentile, and whether a set of chapters does
//
// Shared by the server (the plan's Focus list) and the browser (the chapter picker's live meter), so the two can never
// disagree. Additive by design: a chapter brings its questions a paper, and ticking it moves the count by exactly that.
//   need = ceil(target marks × (1 + buffer) ÷ marks per prepared question), and every section at least its minimum.
// Works for any target the plan accepts; above what every chapter together supports, it says so instead.
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { fractionForPercentile } from "@/constants/catPercentiles";
import {
  DILR_SETS_PER_PAPER,
  MARKS_PER_QUESTION,
  PAPER_QUESTIONS,
  SECTION_MIN_SHARE,
  TARGET_BUFFER,
  TARGET_PERCENTILE_MAX,
  TARGET_PERCENTILE_MIN,
} from "@/constants/plan";

export const COVERAGE_SECTIONS: PyqSection[] = ["VARC", "DILR", "QA"];
export const sectionMaxMarks = (s: PyqSection) => PAPER_QUESTIONS[s] * MARKS_PER_QUESTION;
export const PAPER_MAX_MARKS = COVERAGE_SECTIONS.reduce((sum, s) => sum + sectionMaxMarks(s), 0);

/** What a prepared question is worth, overall and per section, and how many questions the chapters can cover at most. */
export type CoverageBasis = {
  perQuestion: number;
  sectionPerQuestion: Record<PyqSection, number>;
  available: number;
};

export type CoverageNeed = {
  /** Questions a paper the chapters must cover: the total need, or the sum of section minimums if larger. */
  need: number;
  /** Questions a paper each section must cover at least. */
  minimums: Record<PyqSection, number>;
  /** Even every chapter together falls short: the plan then says every chapter counts. */
  ceiling: boolean;
};

export type CoverageCount = { total: number; bySection: Record<PyqSection, number> };

/** A chapter's questions a paper as shown on its row; the meter adds these, so the sum always matches what is on screen. */
export const shownQuestions = (perPaper: number) => Math.round(perPaper * 10) / 10;

export function coverageNeed(targetPercentile: number, basis: CoverageBasis): CoverageNeed {
  const fraction = fractionForPercentile(targetPercentile);
  const targetMarks = fraction * PAPER_MAX_MARKS * (1 + TARGET_BUFFER);
  const minimums = Object.fromEntries(
    COVERAGE_SECTIONS.map((s) => {
      const floorMarks = SECTION_MIN_SHARE * fraction * sectionMaxMarks(s);
      const perQ = basis.sectionPerQuestion[s] || basis.perQuestion;
      // DILR comes in sets: one set beyond the floor, so a paper that leaves out one of your set types still covers it.
      const extra = s === "DILR" ? PAPER_QUESTIONS.DILR / DILR_SETS_PER_PAPER : 0;
      return [s, floorMarks / perQ + extra];
    })
  ) as Record<PyqSection, number>;
  const total = Math.ceil(targetMarks / basis.perQuestion);
  const fromMinimums = Math.ceil(COVERAGE_SECTIONS.reduce((sum, s) => sum + minimums[s], 0));
  const need = Math.max(total, fromMinimums);
  return { need, minimums, ceiling: need > basis.available };
}

export function countCoverage(topics: { key: string; section: PyqSection; perPaper: number }[], counted: Set<string>): CoverageCount {
  const bySection = { VARC: 0, DILR: 0, QA: 0 } as Record<PyqSection, number>;
  for (const t of topics) if (counted.has(t.key)) bySection[t.section] += shownQuestions(t.perPaper);
  const round = (n: number) => Math.round(n * 10) / 10;
  for (const s of COVERAGE_SECTIONS) bySection[s] = round(bySection[s]);
  return { total: round(COVERAGE_SECTIONS.reduce((sum, s) => sum + bySection[s], 0)), bySection };
}

/** Every section still below its minimum. */
export function shortSections(count: CoverageCount, need: CoverageNeed): PyqSection[] {
  return COVERAGE_SECTIONS.filter((s) => count.bySection[s] + 1e-9 < need.minimums[s]);
}

/** The first section still below its minimum, or null. */
export function shortSection(count: CoverageCount, need: CoverageNeed): PyqSection | null {
  return shortSections(count, need)[0] ?? null;
}

export const isEnough = (count: CoverageCount, need: CoverageNeed) => count.total >= need.need && shortSection(count, need) === null;

/** Rounding on the shown rows can leave "every chapter" a hair under the paper's total. */
const ALL_IN_SLACK = 0.05;

/**
 * Whether these chapters reach the goal. Every section must reach its minimum (IIMs cut off each section, so no total
 * makes up for a missing one); then the total must reach the need, or, for a goal beyond what the paper offers, every
 * chapter must be in.
 */
export function coversGoal(count: CoverageCount, need: CoverageNeed, available: number): boolean {
  if (shortSection(count, need)) return false;
  return need.ceiling ? count.total + ALL_IN_SLACK >= available : count.total >= need.need;
}

const PERCENTILE_STEP = 0.1;

/**
 * The highest goal these chapters cover, total and every section minimum alike, so it can never contradict a section
 * warning beside it. Null when they cover no goal the plan accepts.
 */
export function supportedPercentile(count: CoverageCount, basis: CoverageBasis): number | null {
  for (let p = TARGET_PERCENTILE_MAX; p >= TARGET_PERCENTILE_MIN - 1e-9; p = Math.round((p - PERCENTILE_STEP) * 10) / 10) {
    if (isEnough(count, coverageNeed(p, basis))) return p;
  }
  return null;
}

/**
 * The chapters that count towards coverage: those picked, the prerequisites they bring, and those always in (already strong,
 * or read daily). `prerequisites` and `always` come from the caller so this stays independent of where topics are defined.
 */
export function countedTopics(picked: Iterable<string>, prerequisites: (key: string) => string[], always: Iterable<string>, isStrong: (key: string) => boolean): Set<string> {
  const counted = new Set<string>(always);
  const add = (key: string) => {
    if (counted.has(key)) return;
    counted.add(key);
    for (const pre of prerequisites(key)) if (!isStrong(pre)) add(pre);
  };
  for (const key of picked) add(key);
  return counted;
}
