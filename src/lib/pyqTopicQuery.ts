// pyqTopicQuery — pure helpers for CAT and XAT PYQs by topic: the URL selection, its Mongo filter, its pages, its wording and the topic-by-year counts
import type {
  CatSection,
  PyqExam,
  PyqQuestionType,
  PyqSection,
  PyqTopicCounts,
  PyqTopicPaperCounts,
} from "@/app/cat-prep/models/pyq";
import { ALL_PYQ_PAPERS, PYQ_EXAM_PAPERS } from "@/constants/pyqPapers";
import {
  ALL_PYQ_TOPICS,
  PYQ_TOPIC_EXAM_SECTIONS,
  PYQ_TOPIC_EXAM_YEARS,
  PYQ_TOPIC_SECTIONS,
  PYQ_TOPIC_YEARS,
  getPyqTopic,
  type PyqTopic,
} from "@/constants/pyqTopics";
import { PYQ_TOPIC_PRACTICE } from "@/constants/routes";
import { SECTION_QUESTIONS, WEIGHTAGE_YEARS } from "@/constants/topicWeightage";

type SearchParamValue = string | string[] | undefined;

/*
 * All nine years of Reading Comprehension is 438 questions and a 4 MB page. Eighty keeps a
 * typical pick — one topic over three years — on a single page.
 */
export const PYQ_TOPIC_PAGE_SIZE = 80;

/*
 * A topic's own page is read top to bottom and indexed one page at a time, so it holds
 * fewer: forty keeps a Reading Comprehension page, passages and all, to a few hundred KB.
 */
export const PYQ_TOPIC_PAGE_QUESTIONS = 40;

export type PyqTopicSelection = {
  /** The topic's exam, else the one the URL asks for, else CAT. */
  exam: PyqExam;
  topic: PyqTopic | null;
  /** Newest first, each one on offer for the exam, none repeated. */
  years: number[];
};

export type PyqTopicFilter = {
  /** Only the topic's own exam's papers, so CAT and XAT counts never mix. */
  paperSlug: { $in: string[] };
  section: PyqSection;
  examYear: { $in: number[] };
  "topics.slug": { $in: string[]; $nin?: string[] };
  type?: PyqQuestionType;
};

/** A paper a selection draws on, and how many of its questions it contributes. */
export type PyqTopicPaperSize = { paperSlug: string; size: number };

function asArray(value: SearchParamValue): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * The URL is typed by hand as often as it is built by the form, so anything that is not a
 * known topic or an offered year is dropped rather than treated as an error.
 */
export function parsePyqTopicSelection(params: {
  exam?: SearchParamValue;
  topic?: SearchParamValue;
  year?: SearchParamValue;
}): PyqTopicSelection {
  const topic = getPyqTopic(asArray(params.topic)[0] ?? "") ?? null;
  const exam = topic?.exam ?? parseExam(asArray(params.exam)[0]);
  const requested = new Set(asArray(params.year).map(Number));
  return { exam, topic, years: PYQ_TOPIC_EXAM_YEARS[exam].filter((y) => requested.has(y)) };
}

function parseExam(value: string | undefined): PyqExam {
  return value?.toUpperCase() === "XAT" ? "XAT" : "CAT";
}

/** Whether a topic has any question in the years on offer; a topic with none has no page (it 404s). */
export function pyqTopicHasQuestions(paperCounts: PyqTopicPaperCounts, topicSlug: string): boolean {
  return Object.values(paperCounts[topicSlug] ?? {}).some((n) => n > 0);
}

/** Per-paper counts summed into per-year counts, the shape the picker shows. */
export function countsByYear(paperCounts: PyqTopicPaperCounts): PyqTopicCounts {
  const yearOf = new Map(ALL_PYQ_PAPERS.map((p) => [p.slug, p.examYear]));
  return Object.fromEntries(
    Object.entries(paperCounts).map(([topicSlug, byPaper]) => {
      const byYear: Record<number, number> = {};
      for (const [paperSlug, count] of Object.entries(byPaper)) {
        const year = yearOf.get(paperSlug);
        if (year !== undefined) byYear[year] = (byYear[year] ?? 0) + count;
      }
      return [topicSlug, byYear];
    })
  );
}

/** How many of a topic's questions fall in the given years. */
export function topicCountForYears(counts: PyqTopicCounts, topicSlug: string, years: number[]): number {
  const byYear = counts[topicSlug] ?? {};
  return years.reduce((sum, year) => sum + (byYear[year] ?? 0), 0);
}

export type PyqTopicGroup = { group: string; topics: PyqTopic[] };

/** A section's topics under their group headings, keeping catalog order for both. */
export function pyqTopicGroups(section: PyqSection): PyqTopicGroup[] {
  const groups = new Map<string, PyqTopic[]>();
  for (const topic of ALL_PYQ_TOPICS) {
    if (topic.section !== section) continue;
    groups.set(topic.group, [...(groups.get(topic.group) ?? []), topic]);
  }
  return [...groups].map(([group, topics]) => ({ group, topics }));
}

export type PyqTopicYearRow = {
  topic: PyqTopic;
  /** One entry per year of the table, in its order. */
  byYear: { year: number; count: number }[];
  total: number;
};

export type PyqTopicYearSection = {
  section: PyqSection;
  label: string;
  groups: { group: string; rows: PyqTopicYearRow[] }[];
};

export type PyqTopicYearTable = {
  /** The columns every row's `byYear` follows. */
  years: number[];
  sections: PyqTopicYearSection[];
};

/**
 * Every one of an exam's catalog topics with its question count in each of the given years,
 * by section and group. An "All …" topic counts the same questions as the subtopics under
 * it, so rows must not be added up into a section or group total.
 */
export function pyqTopicYearTable(
  counts: PyqTopicCounts,
  exam: PyqExam = "CAT",
  years: number[] = PYQ_TOPIC_EXAM_YEARS[exam]
): PyqTopicYearTable {
  return {
    years,
    sections: PYQ_TOPIC_EXAM_SECTIONS[exam].map(({ section, label }) => ({
      section,
      label,
      groups: pyqTopicGroups(section).map(({ group, topics }) => ({
        group,
        rows: topics.map((topic) => ({
          topic,
          byYear: years.map((year) => ({ year, count: counts[topic.slug]?.[year] ?? 0 })),
          total: topicCountForYears(counts, topic.slug, years),
        })),
      })),
    })),
  };
}

export type PyqTopicWeight = {
  topic: PyqTopic;
  /** Questions in the recent years, the ones the ranking and the share use. */
  recent: number;
  /** `recent` as a fraction of the section's questions in those years. */
  share: number;
  /** One entry per year of the table, newest first. */
  byYear: { year: number; count: number }[];
};

/**
 * A section's topics ranked by their questions in `recentYears`, each with its share of the
 * section's `sectionQuestions` in those years. Counts come from `pyqTopicYearTable`, so the
 * guide and the by-topic index cannot disagree. Ties keep catalog order. Shares overlap the
 * way the rows do ("All Algebra" holds its subtopics) and must not be added up.
 */
export function pyqSectionWeightage(
  counts: PyqTopicCounts,
  section: CatSection,
  recentYears: readonly number[],
  sectionQuestions: number,
  years: number[] = PYQ_TOPIC_YEARS
): PyqTopicWeight[] {
  const rows = pyqTopicYearTable(counts, "CAT", years)
    .sections.filter((s) => s.section === section)
    .flatMap((s) => s.groups.flatMap((g) => g.rows));
  return rows
    .map(({ topic, byYear }) => {
      const recent = topicCountForYears(counts, topic.slug, [...recentYears]);
      return { topic, recent, share: sectionQuestions > 0 ? recent / sectionQuestions : 0, byYear };
    })
    .sort((a, b) => b.recent - a.recent);
}

export type PyqSectionWeightage = {
  section: CatSection;
  label: string;
  /** The section's questions in the WEIGHTAGE_YEARS papers, as counted for the SEO003 FAQs. */
  questions: number;
  rows: PyqTopicWeight[];
};

/** Every section's ranked topics over the WEIGHTAGE_YEARS window, the one shape the guide page reads. */
export function pyqWeightageSections(counts: PyqTopicCounts): PyqSectionWeightage[] {
  return PYQ_TOPIC_SECTIONS.map(({ section, label }) => ({
    section,
    label,
    questions: SECTION_QUESTIONS[section],
    rows: pyqSectionWeightage(counts, section, WEIGHTAGE_YEARS, SECTION_QUESTIONS[section]),
  }));
}

/** 0.4 as "40.0%". */
export function formatShare(share: number): string {
  return `${(share * 100).toFixed(1)}%`;
}

/** The papers a topic's selection draws on, its own exam's only, newest first. */
export function topicPaperSizes(
  byPaper: Record<string, number>,
  years: number[],
  exam: PyqExam
): PyqTopicPaperSize[] {
  return PYQ_EXAM_PAPERS[exam].filter((p) => years.includes(p.examYear) && (byPaper[p.slug] ?? 0) > 0).map(
    (p) => ({ paperSlug: p.slug, size: byPaper[p.slug] })
  );
}

/**
 * Whole papers per page, as many as fit in `pageSize` questions, so a paper's passages,
 * heading and checked count are never split. A paper larger than a page gets one alone.
 */
export function paginatePyqTopicPapers(
  papers: PyqTopicPaperSize[],
  pageSize: number = PYQ_TOPIC_PAGE_SIZE
): PyqTopicPaperSize[][] {
  const pages: PyqTopicPaperSize[][] = [];
  let size = 0;
  for (const paper of papers) {
    if (pages.length === 0 || size + paper.size > pageSize) {
      pages.push([]);
      size = 0;
    }
    pages[pages.length - 1].push(paper);
    size += paper.size;
  }
  return pages;
}

/** A topic page's papers: every year its exam offers, newest first, in pages of whole papers. */
export function pyqTopicPagePapers(byPaper: Record<string, number>, exam: PyqExam): PyqTopicPaperSize[][] {
  return paginatePyqTopicPapers(topicPaperSizes(byPaper, PYQ_TOPIC_EXAM_YEARS[exam], exam), PYQ_TOPIC_PAGE_QUESTIONS);
}

export function sumPaperSizes(papers: PyqTopicPaperSize[]): number {
  return papers.reduce((sum, p) => sum + p.size, 0);
}

export type PyqTopicYearPapers = {
  year: number;
  total: number;
  /** Every paper of the year in slot order, a paper with none of the topic's questions included. */
  papers: { paperSlug: string; examSlot: number | null; count: number }[];
};

/** A topic's questions in each year its exam offers, newest first, and on each of that year's papers. */
export function pyqTopicYearPapers(byPaper: Record<string, number>, exam: PyqExam): PyqTopicYearPapers[] {
  return PYQ_TOPIC_EXAM_YEARS[exam].map((year) => {
    const papers = PYQ_EXAM_PAPERS[exam].filter((p) => p.examYear === year).map((p) => ({
      paperSlug: p.slug,
      examSlot: p.examSlot,
      count: byPaper[p.slug] ?? 0,
    }));
    return { year, total: papers.reduce((sum, p) => sum + p.count, 0), papers };
  });
}

export type PyqTopicSpan = {
  /** The first and latest years with a question on the topic. */
  first: number;
  last: number;
  total: number;
  /** Papers in those years, the ones a per-paper rate divides by. */
  papers: number;
};

/**
 * From a topic's first question to its latest, so a topic first asked in 2019 is not
 * averaged over the 2017 papers. Takes years newest first; a topic with no question spans
 * only the newest year.
 */
export function pyqTopicSpan(years: { year: number; total: number; papers: unknown[] }[]): PyqTopicSpan {
  const asked = years.filter((y) => y.total > 0);
  const first = asked[asked.length - 1]?.year ?? years[0].year;
  const last = asked[0]?.year ?? years[0].year;
  const inSpan = years.filter((y) => y.year >= first && y.year <= last);
  return {
    first,
    last,
    total: inSpan.reduce((sum, y) => sum + y.total, 0),
    papers: inSpan.reduce((sum, y) => sum + y.papers.length, 0),
  };
}

/** "2017–2025", or one year alone. */
export function formatYearSpan({ first, last }: PyqTopicSpan): string {
  return first === last ? `${first}` : `${first}–${last}`;
}

/** The id a set of papers gives each year's block, so a link can land on that year. */
export function pyqTopicYearAnchor(year: number): string {
  return `year-${year}`;
}

/** The 0-based page a `?page=` value asks for, held inside the pages that exist. */
export function parsePageIndex(value: SearchParamValue, pageCount: number): number {
  const n = Number.parseInt(asArray(value)[0] ?? "", 10);
  if (!Number.isFinite(n) || pageCount === 0) return 0;
  return Math.min(Math.max(n, 1), pageCount) - 1;
}

/**
 * The 0-based page a topic page's `/page/<n>` segment names, or null unless it is written
 * exactly as a page after the first that exists: page 1 has no number of its own.
 */
export function parseTopicPageNumber(value: string, pageCount: number): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const n = Number(value);
  return n >= 2 && n <= pageCount ? n - 1 : null;
}

/** The hub with an exam's tab open and nothing picked; CAT's is the bare hub. */
export function pyqTopicExamHref(exam: PyqExam): string {
  return exam === "CAT" ? PYQ_TOPIC_PRACTICE : `${PYQ_TOPIC_PRACTICE}?${new URLSearchParams({ exam: exam.toLowerCase() })}`;
}

export function pyqTopicHref(topicSlug: string, years: number[], pageIndex = 0): string {
  const params = new URLSearchParams({ topic: topicSlug });
  for (const year of years) params.append("year", String(year));
  if (pageIndex > 0) params.set("page", String(pageIndex + 1));
  return `${PYQ_TOPIC_PRACTICE}?${params}`;
}

/** "2023", "2023 and 2020", "2023, 2022 and 2020" */
export function listYears(years: number[]): string {
  if (years.length <= 1) return years.join("");
  return `${years.slice(0, -1).join(", ")} and ${years[years.length - 1]}`;
}

export function questionCountLabel(n: number): string {
  return `${n} question${n === 1 ? "" : "s"}`;
}

/** The topic's questions in the given years, on the given papers if any are named. */
export function buildPyqTopicFilter(topic: PyqTopic, years: number[], paperSlugs?: string[]): PyqTopicFilter {
  const papers = PYQ_EXAM_PAPERS[topic.exam].filter(
    (p) => years.includes(p.examYear) && (paperSlugs?.includes(p.slug) ?? true)
  );
  return {
    paperSlug: { $in: papers.map((p) => p.slug) },
    section: topic.section,
    examYear: { $in: years },
    "topics.slug": topic.excludeTags
      ? { $in: topic.tags, $nin: topic.excludeTags }
      : { $in: topic.tags },
    ...(topic.type ? { type: topic.type } : {}),
  };
}
