// pyqPapers — static lists of the CAT and XAT previous-year papers (mirrors the PYQ-scraper PAPERS lists), each exam's sections, section pages and short-slug redirects
import type { CatSection, PyqExam, PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_HUB_PATH, PYQ_INDEX, pyqPaperPath } from "./routes";
import { xatRulesFor } from "./xatRules";

export type PyqPaperMeta = {
  slug: string;
  exam: PyqExam;
  examYear: number;
  examSlot: number | null;
  /** CAT 2003's paper leaked and the test was held again; this is the leaked one, not the re-test's. */
  leaked?: true;
};

/**
 * What the naming helpers read. `exam` may be left out for CAT: the topic pages and the
 * revision notes only ever hold CAT questions and carry no exam of their own.
 */
export type PyqPaperRef = { exam?: PyqExam; examYear: number; examSlot: number | null };

export function pyqExamOf(paper: { exam?: PyqExam }): PyqExam {
  return paper.exam ?? "CAT";
}

/** Stamps one exam on every entry of a list written without it (papers, topics). */
export const withExam = <T extends object>(exam: PyqExam, items: T[]): (T & { exam: PyqExam })[] =>
  items.map((item) => ({ ...item, exam }));

/**
 * The CAT papers. Every count, year range and weightage that describes "CAT papers" reads
 * this list; ALL_PYQ_PAPERS adds XAT for what serves every paper (routes, sitemaps, the hub).
 */
export const PYQ_PAPERS: PyqPaperMeta[] = withExam("CAT", [
  // CAT 2026 was collected from Apti4All (PYQ-scraper/scrape_apti4all.py), the rest from Cracku.
  { slug: "cat-2026-slot-1-question-paper-solved", examYear: 2026, examSlot: 1 },
  { slug: "cat-2026-slot-2-question-paper-solved", examYear: 2026, examSlot: 2 },
  { slug: "cat-2026-slot-3-question-paper-solved", examYear: 2026, examSlot: 3 },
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
]);

/**
 * XAT's Part 1 (VALR, DM, QADI) for each year, as the papers were set
 * (PYQ-scraper/import_xat_cl.py). One paper a year, so no slot. The slugs are written out:
 * scripts/check-content-links.mjs reads them from this file to match them against Mongo.
 */
export const XAT_PAPERS: PyqPaperMeta[] = withExam("XAT", [
  { slug: "xat-2026-question-paper-solved", examYear: 2026, examSlot: null },
  { slug: "xat-2025-question-paper-solved", examYear: 2025, examSlot: null },
  { slug: "xat-2024-question-paper-solved", examYear: 2024, examSlot: null },
  { slug: "xat-2023-question-paper-solved", examYear: 2023, examSlot: null },
  { slug: "xat-2022-question-paper-solved", examYear: 2022, examSlot: null },
  { slug: "xat-2021-question-paper-solved", examYear: 2021, examSlot: null },
  { slug: "xat-2020-question-paper-solved", examYear: 2020, examSlot: null },
  { slug: "xat-2019-question-paper-solved", examYear: 2019, examSlot: null },
  { slug: "xat-2018-question-paper-solved", examYear: 2018, examSlot: null },
  { slug: "xat-2017-question-paper-solved", examYear: 2017, examSlot: null },
]);

export const ALL_PYQ_PAPERS: PyqPaperMeta[] = [...PYQ_PAPERS, ...XAT_PAPERS];

/** The exams with past papers, in the order every surface lists them. */
export const PYQ_EXAMS: readonly PyqExam[] = ["CAT", "XAT"];

/** Each exam's own papers, newest first: what a count or list restricted to one exam reads. */
export const PYQ_EXAM_PAPERS: Record<PyqExam, PyqPaperMeta[]> = { CAT: PYQ_PAPERS, XAT: XAT_PAPERS };

export const XAT_EARLIEST_YEAR = Math.min(...XAT_PAPERS.map((p) => p.examYear));
export const XAT_LATEST_YEAR = Math.max(...XAT_PAPERS.map((p) => p.examYear));

/** Each exam's sections in the order it sits them, which every paper view follows. */
export const PYQ_EXAM_SECTIONS: Record<PyqExam, readonly PyqSection[]> = {
  CAT: ["VARC", "DILR", "QA"],
  XAT: ["VALR", "DM", "QADI"],
};

export function pyqSectionsOf(paper: { exam?: PyqExam }): readonly PyqSection[] {
  return PYQ_EXAM_SECTIONS[pyqExamOf(paper)];
}

/**
 * The CAT section whose syllabus line (colour and bullet) a section rides: XAT's verbal
 * section is drawn on the VARC line, Decision Making on DILR's and QADI on Quant's.
 */
export const PYQ_SECTION_LINE: Record<PyqSection, CatSection> = {
  VARC: "VARC",
  DILR: "DILR",
  QA: "QA",
  VALR: "VARC",
  DM: "DILR",
  QADI: "QA",
};

export function pyqPaperLabel(paper: PyqPaperRef): string {
  const exam = pyqExamOf(paper);
  return paper.examSlot ? `${exam} ${paper.examYear} — Slot ${paper.examSlot}` : `${exam} ${paper.examYear}`;
}

/**
 * The paper as a searcher types it — "CAT 2025 Slot 1" rather than the display label's
 * em dash. Kept separate from `pyqPaperLabel` because that one is an on-screen heading,
 * where the dash reads better, and this one goes in the title tag.
 */
export function pyqPaperSearchName(paper: PyqPaperRef): string {
  const exam = pyqExamOf(paper);
  return paper.examSlot ? `${exam} ${paper.examYear} Slot ${paper.examSlot}` : `${exam} ${paper.examYear}`;
}

/**
 * The title tag and h1 of a paper page: "<year> <slot> question paper with solutions" is the
 * phrase people search, and "answer key" is on most of those searches too.
 */
export function pyqPaperTitle(paper: PyqPaperRef): string {
  return `${pyqPaperSearchName(paper)} Question Paper with Solutions & Answer Key`;
}

export function getPyqPaper(slug: string): PyqPaperMeta | undefined {
  return ALL_PYQ_PAPERS.find((p) => p.slug === slug);
}

/** The past-papers index a paper belongs on: CAT's or XAT's. */
export function pyqPaperHubPath(slug: string): string {
  return PYQ_HUB_PATH[getPyqPaper(slug)?.exam ?? "CAT"];
}

/**
 * Every CAT paper can be sat as a timed mock, and an XAT paper whose year's time and marking are
 * in XAT_RULES: its mock is timed and marked by them (src/lib/mockScoring.ts).
 */
export function hasPyqMock(paper: { exam?: PyqExam; examYear: number }): boolean {
  return pyqExamOf(paper) === "CAT" || xatRulesFor(paper.examYear) !== undefined;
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
 * Each section's page under a paper: the URL segment, the name in its title, and the section's
 * full name (the Quiz schema's `teaches`). Students search "slot 1 quant" and "lrdi", so the
 * CAT slugs and titles use those words rather than "QA".
 */
export const PYQ_SECTION_PAGES: Record<PyqSection, { slug: string; name: string; short: string; full: string }> = {
  VARC: { slug: "varc", name: "VARC", short: "VARC", full: "Verbal Ability & Reading Comprehension" },
  DILR: { slug: "dilr", name: "DILR (LRDI)", short: "DILR", full: "Data Interpretation & Logical Reasoning" },
  QA: { slug: "quant", name: "Quant (QA)", short: "Quant", full: "Quantitative Ability" },
  VALR: { slug: "valr", name: "Verbal & Logical Ability (VALR)", short: "VALR", full: "Verbal & Logical Ability" },
  DM: { slug: "dm", name: "Decision Making", short: "DM", full: "Decision Making" },
  QADI: { slug: "qadi", name: "Quant & DI (QADI)", short: "QADI", full: "Quantitative Ability & Data Interpretation" },
};

/**
 * CAT slot papers (2017 on) and every XAT paper get a page per section: they sit today's
 * three sections. The single CAT archive papers predate that split, so a "VARC" page for
 * 1998 would describe a section the paper never had.
 */
export function hasSectionPages(paper: { exam?: PyqExam; examSlot: number | null }): boolean {
  return pyqExamOf(paper) === "XAT" || paper.examSlot !== null;
}

/** "CAT 2025 Slot 1 Quant (QA)": a section page's name as it is searched. */
export function pyqSectionSearchName(paper: PyqPaperRef, section: PyqSection): string {
  return `${pyqPaperSearchName(paper)} ${PYQ_SECTION_PAGES[section].name}`;
}

export function pyqSectionTitle(paper: PyqPaperRef, section: PyqSection): string {
  return `${pyqSectionSearchName(paper, section)} Questions with Solutions & Answer Key`;
}

/** Within the paper's exam only, so "dm" is no section of a CAT paper and "varc" none of an XAT one. */
export function pyqSectionBySlug(exam: PyqExam, slug: string): PyqSection | undefined {
  return PYQ_EXAM_SECTIONS[exam].find((s) => PYQ_SECTION_PAGES[s].slug === slug);
}

const PAPER_SLUG_SUFFIX = "-question-paper-solved";

export type PyqShortSlugRedirect = { source: string; destination: string; statusCode: 301 };

/**
 * People and answer engines guess a paper's URL without the suffix ("cat-2024-slot-1",
 * "xat-2024"), and 2017's real CAT slugs say "shift" where every other year says "slot". Each
 * paper answers to its slug without the suffix and to the plain "<exam>-<year>[-slot-<n>]"
 * form, as a permanent redirect.
 */
export function pyqShortSlugRedirects(): PyqShortSlugRedirect[] {
  return ALL_PYQ_PAPERS.flatMap((p) => {
    const exam = p.exam.toLowerCase();
    const plain = p.examSlot ? `${exam}-${p.examYear}-slot-${p.examSlot}` : `${exam}-${p.examYear}`;
    const shorts = new Set([p.slug.replace(PAPER_SLUG_SUFFIX, ""), plain]);
    shorts.delete(p.slug);
    return [...shorts].map((short) => ({
      source: `${PYQ_INDEX}/${short}`,
      destination: pyqPaperPath(p.slug),
      statusCode: 301 as const,
    }));
  });
}
