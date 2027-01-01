// pyqSource — where the CAT and XAT past papers come from, for the source lines and the "official paper" FAQ

import {
  OLD_PATTERN_LAST_YEAR,
  PYQ_EARLIEST_YEAR,
  PYQ_LATEST_YEAR,
  PYQ_PAPERS,
  getPyqPaper,
  hasSectionPages,
  pyqExamOf,
  pyqPaperSearchName,
  type PyqPaperRef,
} from "@/constants/pyqPapers";

type PaperRef = PyqPaperRef & { paperSlug: string };

/*
 * What the repo can back up (planning/P009, catFormatHistory):
 * - from 2017 the IIMs publish each slot's paper with its key; before 2009 the paper-based
 *   papers became public after the exam; 2009–2016 were never released;
 * - CAT 2003 leaked and was held again;
 * - XLRI sets XAT, and these pages hold its Part 1 only: General Knowledge is left out.
 * Where each copy was collected from, and that the answers are not yet checked against the IIM
 * final keys, is recorded in pyqPapers.ts and the PYQ-scraper scripts, not shown on the page
 * (Vivek, 2026-12-30).
 */
function provenance(paper: PaperRef): { verdict: string; origin: string } {
  const name = pyqPaperSearchName(paper);
  if (getPyqPaper(paper.paperSlug)?.leaked) {
    return {
      verdict: "Not quite.",
      origin: `${name} was cancelled after its paper leaked, and the test was held again. This is the leaked paper, not the one set for the re-test.`,
    };
  }
  if (pyqExamOf(paper) === "XAT") {
    return {
      verdict: "Yes.",
      origin: `These are the questions of the paper XLRI set for ${name}: all of Part 1 (Verbal & Logical Ability, Decision Making, and Quantitative Ability & Data Interpretation), without the General Knowledge part. It is not a memory-based recreation.`,
    };
  }
  if (hasSectionPages(paper)) {
    return {
      verdict: "Yes.",
      origin: `These are the questions of the paper the IIMs released after ${name}, not a memory-based recreation.`,
    };
  }
  return {
    verdict: "Yes.",
    origin: `This is the ${name} question paper, from the paper-based years when the paper became public after the exam, not a memory-based recreation.`,
  };
}

/** One line for the top of a paper page and its print view. */
export function pyqSourceLine(paper: PaperRef): string {
  return provenance(paper).origin;
}

/** Merged into the paper page's FAQPage, so the answer engines that ask get the same answer as the page. */
export function pyqOfficialFaq(paper: PaperRef): { question: string; answer: string } {
  const { verdict, origin } = provenance(paper);
  return {
    question: `Is this the official ${pyqPaperSearchName(paper)} paper?`,
    answer: `${verdict} ${origin}`,
  };
}

const FIRST_SLOT_YEAR = Math.min(...PYQ_PAPERS.filter(hasSectionPages).map((p) => p.examYear));
const LEAKED_YEARS = PYQ_PAPERS.filter((p) => p.leaked).map((p) => p.examYear);

/** The past-papers hub's source line. */
export const PYQ_HUB_SOURCE_LINE =
  `The ${FIRST_SLOT_YEAR}–${PYQ_LATEST_YEAR} papers are the ones the IIMs released after each slot; the ${PYQ_EARLIEST_YEAR}–${OLD_PATTERN_LAST_YEAR} papers became public after the paper-based exams` +
  `${LEAKED_YEARS.length ? `, except CAT ${LEAKED_YEARS.join(", ")}: that is the paper that leaked, after which the test was held again` : ""}. ` +
  "None is a memory-based recreation.";

/** The XAT papers' source line on the hub. */
export const XAT_HUB_SOURCE_LINE =
  "Each is the paper XLRI set for that year's XAT, all of Part 1; the General Knowledge part is left out. None is a memory-based recreation.";
