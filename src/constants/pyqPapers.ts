// pyqPapers — static list of scraped CAT previous-year papers (mirrors the PYQ-scraper PAPERS lists), their section pages and short-slug redirects
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_INDEX, pyqPaperPath } from "./routes";

export const PYQ_COLLECTORS = { cracku: "Cracku", apti4all: "Apti4All" } as const;
export type PyqCollector = keyof typeof PYQ_COLLECTORS;

export type PyqPaperMeta = {
  slug: string;
  examYear: number;
  examSlot: number | null;
  /** CAT 2003's paper leaked and the test was held again; this is the leaked one, not the re-test's. */
  leaked?: true;
  /** Whose solved copy the questions, keys and explanations were collected from; Cracku unless set. */
  collectedFrom?: PyqCollector;
};

export const PYQ_PAPERS: PyqPaperMeta[] = [
  { slug: "cat-2026-slot-1-question-paper-solved", examYear: 2026, examSlot: 1, collectedFrom: "apti4all" },
  { slug: "cat-2026-slot-2-question-paper-solved", examYear: 2026, examSlot: 2, collectedFrom: "apti4all" },
  { slug: "cat-2026-slot-3-question-paper-solved", examYear: 2026, examSlot: 3, collectedFrom: "apti4all" },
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
  { slug: "cat-2003-leaked-question-paper-solved", examYear: 2003, examSlot: null, leaked: true },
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

/**
 * The title tag and h1 of a paper page: "<year> <slot> question paper with solutions" is the
 * phrase people search, and "answer key" is on most of those searches too.
 */
export function pyqPaperTitle(paper: { examYear: number; examSlot: number | null }): string {
  return `${pyqPaperSearchName(paper)} Question Paper with Solutions & Answer Key`;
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

/**
 * Each section's page under a slot paper: the URL segment and the name in its title. Students
 * search "slot 1 quant" and "lrdi", so the slug and title use those words rather than "QA".
 */
export const PYQ_SECTION_PAGES: Record<PyqSection, { slug: string; name: string; short: string }> = {
  VARC: { slug: "varc", name: "VARC", short: "VARC" },
  DILR: { slug: "dilr", name: "DILR (LRDI)", short: "DILR" },
  QA: { slug: "quant", name: "Quant (QA)", short: "Quant" },
};

/**
 * Only slot papers (2017 on) get a page per section: they sit today's three timed sections.
 * The single archive papers predate that split, so a "VARC" page for 1998 would describe a
 * section the paper never had.
 */
export function hasSectionPages(paper: { examSlot: number | null }): boolean {
  return paper.examSlot !== null;
}

/** "CAT 2025 Slot 1 Quant (QA)": a section page's name as it is searched. */
export function pyqSectionSearchName(paper: { examYear: number; examSlot: number | null }, section: PyqSection): string {
  return `${pyqPaperSearchName(paper)} ${PYQ_SECTION_PAGES[section].name}`;
}

export function pyqSectionTitle(paper: { examYear: number; examSlot: number | null }, section: PyqSection): string {
  return `${pyqSectionSearchName(paper, section)} Questions with Solutions & Answer Key`;
}

export function pyqSectionBySlug(slug: string): PyqSection | undefined {
  return (Object.keys(PYQ_SECTION_PAGES) as PyqSection[]).find((s) => PYQ_SECTION_PAGES[s].slug === slug);
}

const PAPER_SLUG_SUFFIX = "-question-paper-solved";

export type PyqShortSlugRedirect = { source: string; destination: string; statusCode: 301 };

/**
 * People and answer engines guess a paper's URL without the suffix ("cat-2024-slot-1"), and
 * 2017's real slugs say "shift" where every other year says "slot". Each paper answers to its
 * slug without the suffix and to the plain "cat-<year>[-slot-<n>]" form, as a permanent redirect.
 */
export function pyqShortSlugRedirects(): PyqShortSlugRedirect[] {
  return PYQ_PAPERS.flatMap((p) => {
    const plain = p.examSlot ? `cat-${p.examYear}-slot-${p.examSlot}` : `cat-${p.examYear}`;
    const shorts = new Set([p.slug.replace(PAPER_SLUG_SUFFIX, ""), plain]);
    shorts.delete(p.slug);
    return [...shorts].map((short) => ({
      source: `${PYQ_INDEX}/${short}`,
      destination: pyqPaperPath(p.slug),
      statusCode: 301 as const,
    }));
  });
}
