// pyqPapers — static list of scraped CAT previous-year papers, mirrors PYQ-scraper/scrape_cracku.py PAPERS

export type PyqPaperMeta = {
  slug: string;
  examYear: number;
  examSlot: number | null;
};

export const PYQ_PAPERS: PyqPaperMeta[] = [
  { slug: "cat-2025-slot-1-question-paper-solved", examYear: 2025, examSlot: 1 },
  { slug: "cat-2025-slot-2-question-paper-solved", examYear: 2025, examSlot: 2 },
  { slug: "cat-2025-slot-3-question-paper-solved", examYear: 2025, examSlot: 3 },
  { slug: "cat-2024-slot-1-question-paper-solved", examYear: 2024, examSlot: 1 },
  { slug: "cat-2024-slot-2-question-paper-solved", examYear: 2024, examSlot: 2 },
  { slug: "cat-2024-slot-3-question-paper-solved", examYear: 2024, examSlot: 3 },
  { slug: "cat-2023-slot-1-question-paper-solved", examYear: 2023, examSlot: 1 },
  { slug: "cat-2023-slot-2-question-paper-solved", examYear: 2023, examSlot: 2 },
  { slug: "cat-2023-slot-3-question-paper-solved", examYear: 2023, examSlot: 3 },
  { slug: "cat-2022-slot-1-question-paper-solved", examYear: 2022, examSlot: 1 },
  { slug: "cat-2022-slot-2-question-paper-solved", examYear: 2022, examSlot: 2 },
  { slug: "cat-2022-slot-3-question-paper-solved", examYear: 2022, examSlot: 3 },
  { slug: "cat-2021-slot-1-question-paper-solved", examYear: 2021, examSlot: 1 },
  { slug: "cat-2021-slot-2-question-paper-solved", examYear: 2021, examSlot: 2 },
  { slug: "cat-2021-slot-3-question-paper-solved", examYear: 2021, examSlot: 3 },
  { slug: "cat-2020-slot-1-question-paper-solved", examYear: 2020, examSlot: 1 },
  { slug: "cat-2020-slot-2-question-paper-solved", examYear: 2020, examSlot: 2 },
  { slug: "cat-2020-slot-3-question-paper-solved", examYear: 2020, examSlot: 3 },
  { slug: "cat-2019-slot-1-question-paper-solved", examYear: 2019, examSlot: 1 },
  { slug: "cat-2019-slot-2-question-paper-solved", examYear: 2019, examSlot: 2 },
  { slug: "cat-2018-slot-1-question-paper-solved", examYear: 2018, examSlot: 1 },
  { slug: "cat-2018-slot-2-question-paper-solved", examYear: 2018, examSlot: 2 },
  { slug: "cat-2017-shift-1-question-paper-solved", examYear: 2017, examSlot: 1 },
  { slug: "cat-2017-shift-2-question-paper-solved", examYear: 2017, examSlot: 2 },
  // Archive: single paper per year, no slot
  { slug: "cat-2008-question-paper-solved", examYear: 2008, examSlot: null },
  { slug: "cat-2007-question-paper-solved", examYear: 2007, examSlot: null },
  { slug: "cat-2006-question-paper-solved", examYear: 2006, examSlot: null },
  { slug: "cat-2005-question-paper-solved", examYear: 2005, examSlot: null },
  { slug: "cat-2004-question-paper-solved", examYear: 2004, examSlot: null },
  { slug: "cat-2003-leaked-question-paper-solved", examYear: 2003, examSlot: null },
  { slug: "cat-2002-question-paper-solved", examYear: 2002, examSlot: null },
  { slug: "cat-2001-question-paper-solved", examYear: 2001, examSlot: null },
  { slug: "cat-2000-question-paper-solved", examYear: 2000, examSlot: null },
  { slug: "cat-1999-question-paper-solved", examYear: 1999, examSlot: null },
  { slug: "cat-1998-question-paper-solved", examYear: 1998, examSlot: null },
  { slug: "cat-1997-question-paper-solved", examYear: 1997, examSlot: null },
  { slug: "cat-1996-question-paper-solved", examYear: 1996, examSlot: null },
  { slug: "cat-1991-question-paper-solved", examYear: 1991, examSlot: null },
  { slug: "cat-1990-question-paper-solved", examYear: 1990, examSlot: null },
];

export function pyqPaperLabel(paper: { examYear: number; examSlot: number | null }): string {
  return paper.examSlot ? `CAT ${paper.examYear} — Slot ${paper.examSlot}` : `CAT ${paper.examYear}`;
}

/**
 * The paper as a searcher types it — "CAT 2025 Slot 1" rather than the display label's
 * em dash. Kept separate from `pyqPaperLabel` because that one is an on-screen heading,
 * where the dash reads better, and this one goes in the title tag.
 */
export function pyqPaperSearchName(paper: { examYear: number; examSlot: number | null }): string {
  return paper.examSlot ? `CAT ${paper.examYear} Slot ${paper.examSlot}` : `CAT ${paper.examYear}`;
}

export function getPyqPaper(slug: string): PyqPaperMeta | undefined {
  return PYQ_PAPERS.find((p) => p.slug === slug);
}

/**
 * Derived rather than written down. The page copy used to carry "1990–2025" beside the
 * label "years covered", which claimed 36 years for a set that holds 24: 1992–1995 and
 * 2009–2016 have no paper. Anything describing the collection reads these.
 */
export const PYQ_YEARS_COVERED = [...new Set(PYQ_PAPERS.map((p) => p.examYear))].sort(
  (a, b) => a - b
);

/**
 * The last year of the old exam pattern (paper-based, more questions, five options in some years); later papers are
 * the current pattern. The PYQ list sets these apart and points to the daily challenge, which draws on them first.
 * scripts/lib/dailyPoolRules.mjs (`isPreferredYear`) uses the same year and can't import this file.
 */
export const OLD_PATTERN_LAST_YEAR = 2008;

export const PYQ_EARLIEST_YEAR = PYQ_YEARS_COVERED[0];
export const PYQ_LATEST_YEAR = PYQ_YEARS_COVERED[PYQ_YEARS_COVERED.length - 1];
