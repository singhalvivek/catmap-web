// xatRules — each XAT year's exam date, Part 1 time and marking scheme, for the paper pages and the XAT mock

/*
 * Compiled 2027-01-01 into careerlauncher-mocks/reports/xat/xat-rules.json, from XLRI's own
 * papers and bulletins on xatonline.in where they exist and from coaching analyses that agree
 * where they do not (2017 has no reachable XLRI page). Per year:
 * - 2017: time4education.com/xat-analysis/2017, insideiim.com/xat-2017-new-pattern-revealed,
 *   mbauniverse.com/article/id/10005/XAT-2017
 * - 2018: xatonline.in xat2018_paper.pdf, time4education.com/xat-analysis/2018,
 *   mbauniverse.com/article/id/10578/xat-2018-exam-pattern (pre-exam coverage said 12 free
 *   skips; the paper and the post-exam analyses say 8)
 * - 2019: xatonline.in XAT_2019.pdf, time4education.com/xat-analysis/2019, careers360 analysis
 * - 2020: xatonline.in XAT__2020.pdf, time4education.com/xat-analysis/2020
 * - 2021: xatonline.in XAT2021MasterQPPdf_v11.pdf, time4education.com/xat-analysis/2021
 * - 2022: xatonline.in XAT2022MasterQPPdf.pdf, time4education.com/xat-analysis/2022
 * - 2023: xatonline.in "XAT 2023 QP.pdf", time4education.com/xat-analysis/2023
 * - 2024: xatonline.in "XAT 2024 Overview.pdf", XAT-2024.pdf and the 2024 bulletin
 * - 2025: xatonline.in "Important Instructions for XAT 2025.pdf" and the 2025 overview
 * - 2026: xatonline.in Important_Instructions_XAT_2026.pdf, XAT-2026-Overview-2.pdf, the e-bulletin
 * General Knowledge is never marked negatively, never counts towards the skip penalty and never
 * counts towards the XAT score used for shortlisting, so only Part 1 is described here.
 */

export type XatMarking = {
  correct: number;
  wrong: number;
  /** Deducted for each unanswered Part 1 question beyond `freeUnanswered`, counted across all of Part 1. */
  unansweredPenalty: number;
  freeUnanswered: number;
};

export type XatYearRules = {
  /** ISO date of the exam. */
  date: string;
  /** The time for Part 1, the three sections on these pages together: XAT times them as one block. */
  part1Minutes: number;
  marking: XatMarking;
  options: number;
};

const PENALTY_2017 = { correct: 1, wrong: -0.25, unansweredPenalty: -0.05, freeUnanswered: 12 };
const PENALTY_2018 = { correct: 1, wrong: -0.25, unansweredPenalty: -0.05, freeUnanswered: 8 };
const PENALTY_SINCE_2019 = { correct: 1, wrong: -0.25, unansweredPenalty: -0.1, freeUnanswered: 8 };

const XAT_OPTIONS = 5;

export const XAT_RULES: Record<number, XatYearRules> = {
  2017: { date: "2017-01-08", part1Minutes: 170, marking: PENALTY_2017, options: XAT_OPTIONS },
  2018: { date: "2018-01-07", part1Minutes: 170, marking: PENALTY_2018, options: XAT_OPTIONS },
  2019: { date: "2019-01-06", part1Minutes: 165, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2020: { date: "2020-01-05", part1Minutes: 165, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2021: { date: "2021-01-03", part1Minutes: 165, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2022: { date: "2022-01-02", part1Minutes: 165, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2023: { date: "2023-01-08", part1Minutes: 175, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2024: { date: "2024-01-07", part1Minutes: 175, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2025: { date: "2025-01-05", part1Minutes: 170, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
  2026: { date: "2026-01-04", part1Minutes: 170, marking: PENALTY_SINCE_2019, options: XAT_OPTIONS },
};

export function xatRulesFor(year: number): XatYearRules | undefined {
  return XAT_RULES[year];
}

/** "+1", "−0.25": a real minus sign and two decimals, as the marks are printed in XLRI's own instructions. */
export function signedMarks(n: number): string {
  return `${n < 0 ? "−" : "+"}${Number.isInteger(n) ? Math.abs(n) : Math.abs(n).toFixed(2)}`;
}

/** "+1 for a right answer, −0.25 for a wrong one, −0.10 for each question left unanswered beyond 8". */
export function xatMarkingLine(m: XatMarking): string {
  return `${signedMarks(m.correct)} for a right answer, ${signedMarks(m.wrong)} for a wrong one, ${signedMarks(m.unansweredPenalty)} for each question left unanswered beyond ${m.freeUnanswered} (counted across the three sections)`;
}

/** "7 January 2024": the exam date as the facts block shows it. */
export function xatExamDateLabel(rules: XatYearRules): string {
  return new Date(`${rules.date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
