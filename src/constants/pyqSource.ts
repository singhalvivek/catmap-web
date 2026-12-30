// pyqSource — where the past papers come from and how far their answers were checked, for the source lines and the "official paper" FAQ

import {
  OLD_PATTERN_LAST_YEAR,
  PYQ_EARLIEST_YEAR,
  PYQ_COLLECTORS,
  PYQ_LATEST_YEAR,
  PYQ_PAPERS,
  getPyqPaper,
  hasSectionPages,
  pyqPaperSearchName,
} from "@/constants/pyqPapers";

type PaperRef = { paperSlug: string; examYear: number; examSlot: number | null };

/*
 * What the repo can back up, and no more (planning/P004, P009, catFormatHistory):
 * - every question, answer key and explanation was scraped from Cracku's solved papers
 *   (PYQ-scraper/scrape_cracku.py into cracku_pyq_*), except CAT 2026, from Apti4All's
 *   (scrape_apti4all.py, after Cracku put its 2026 keys behind a login);
 * - from 2017 the IIMs publish each slot's paper with its key; before 2009 the paper-based
 *   papers became public after the exam; 2009–2016 were never released;
 * - CAT 2003 leaked and was held again, and its keys are Cracku's, not IIM's;
 * - no answer has been checked against an IIM final key across the board.
 * Change this copy when that last point changes, not before.
 */
function collected(paper: PaperRef): string {
  const who = PYQ_COLLECTORS[getPyqPaper(paper.paperSlug)?.collectedFrom ?? "cracku"];
  return `The question text, answer keys and explanations were collected from ${who}'s solved copy of the paper`;
}

function provenance(paper: PaperRef): { verdict: string; origin: string; checked: string } {
  const name = pyqPaperSearchName(paper);
  const collectedLine = collected(paper);
  if (getPyqPaper(paper.paperSlug)?.leaked) {
    return {
      verdict: "Not quite.",
      origin: `${name} was cancelled after its paper leaked, and the test was held again. This is the leaked paper, not the one set for the re-test.`,
      checked: `${collectedLine}; the answers are Cracku's, not an IIM key.`,
    };
  }
  if (hasSectionPages(paper)) {
    return {
      verdict: "Yes.",
      origin: `These are the questions of the paper the IIMs released after ${name}, not a memory-based recreation.`,
      checked: `${collectedLine}; StudyNaksha has not yet checked the answers against the IIMs' final answer key.`,
    };
  }
  return {
    verdict: "Yes.",
    origin: `This is the ${name} question paper, from the paper-based years when the paper became public after the exam, not a memory-based recreation.`,
    checked: `${collectedLine}; the answers have not been checked against an official answer key.`,
  };
}

/** One line for the top of a paper page and its print view. */
export function pyqSourceLine(paper: PaperRef): string {
  const { origin, checked } = provenance(paper);
  return `${origin} ${checked}`;
}

/** Merged into the paper page's FAQPage, so the answer engines that ask get the same answer as the page. */
export function pyqOfficialFaq(paper: PaperRef): { question: string; answer: string } {
  const { verdict, origin, checked } = provenance(paper);
  return {
    question: `Is this the official ${pyqPaperSearchName(paper)} paper?`,
    answer: `${verdict} ${origin} ${checked}`,
  };
}

const FIRST_SLOT_YEAR = Math.min(...PYQ_PAPERS.filter(hasSectionPages).map((p) => p.examYear));
const APTI4ALL_YEARS = [...new Set(PYQ_PAPERS.filter((p) => p.collectedFrom === "apti4all").map((p) => p.examYear))];
const LEAKED_YEARS = PYQ_PAPERS.filter((p) => p.leaked).map((p) => p.examYear);

/** The past-papers hub's source line. */
export const PYQ_HUB_SOURCE_LINE =
  `The ${FIRST_SLOT_YEAR}–${PYQ_LATEST_YEAR} papers are the ones the IIMs released after each slot; the ${PYQ_EARLIEST_YEAR}–${OLD_PATTERN_LAST_YEAR} papers became public after the paper-based exams` +
  `${LEAKED_YEARS.length ? `, except CAT ${LEAKED_YEARS.join(", ")}: that is the paper that leaked, after which the test was held again` : ""}. ` +
  "None is a memory-based recreation. The question text, answer keys and explanations were collected from Cracku's solved papers" +
  `${APTI4ALL_YEARS.length ? ` (CAT ${APTI4ALL_YEARS.join(", ")}: from Apti4All's)` : ""}; the answers have not yet been checked against the official keys.`;
