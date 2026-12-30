// pyqTopicPage — counts, copy, links and metadata for one past-paper topic's own pages, shared by its first and numbered pages
import type { Metadata } from "next";
import { ENV } from "@/config/env";
import type { PyqTopicPaperCounts } from "@/app/cat-prep/models/pyq";
import {
  PYQ_TOPIC_PRACTICE_CHAPTER,
  getPyqTopic,
  pyqTopicChildren,
  pyqTopicPageName,
  pyqTopicParent,
  type PyqTopic,
} from "@/constants/pyqTopics";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { PYQ_TOPIC_NODE } from "@/constants/topicWeightage";
import { PYQ_INDEX, PYQ_TOPIC_PRACTICE, pyqTopicPagePath } from "@/constants/routes";
import { PYQ_TOPIC_CRUMB_NAME } from "@/constants/structuredData";
import { fetchPyqTopicPaperCounts } from "@/lib/pyqQueries";
import {
  formatYearSpan,
  pyqTopicPagePapers,
  pyqTopicSpan,
  pyqTopicYearPapers,
  type PyqTopicPaperSize,
  type PyqTopicSpan,
  type PyqTopicYearPapers,
} from "@/lib/pyqTopicQuery";
import type { AnchorLink } from "@/lib/citationAnchor";
import { findNodeById, syllabusNodeHref } from "@/app/cat-prep/lib/nodeMetadata";
import { practiceChapterHref } from "@/app/cat-prep/components/practice/practiceHref";

/** A topic linked from another topic's page, with its questions over the offered years. */
export type RelatedPyqTopic = { topic: PyqTopic; name: string; total: number };

export type PyqTopicSummary = {
  topic: PyqTopic;
  name: string;
  /** Every offered year, newest first. */
  years: PyqTopicYearPapers[];
  span: PyqTopicSpan;
  /** Whole papers per page, newest first. */
  pages: PyqTopicPaperSize[][];
  parent?: RelatedPyqTopic;
  children: RelatedPyqTopic[];
  /** The title and h1 every page of the topic shares. */
  title: string;
  links: AnchorLink[];
};

function topicTotal(counts: PyqTopicPaperCounts, topic: PyqTopic): number {
  return Object.values(counts[topic.slug] ?? {}).reduce((sum, n) => sum + n, 0);
}

function related(counts: PyqTopicPaperCounts, topic: PyqTopic): RelatedPyqTopic {
  return { topic, name: pyqTopicPageName(topic), total: topicTotal(counts, topic) };
}

// The lesson and the practice chapter for the same skill, where constants map one.
function studyLinks(topic: PyqTopic, parent?: RelatedPyqTopic): AnchorLink[] {
  const links: AnchorLink[] = [];
  const nodeId = PYQ_TOPIC_NODE[topic.slug];
  const nodeHref = nodeId === undefined ? undefined : syllabusNodeHref(nodeId);
  const node = nodeId === undefined ? undefined : findNodeById(nodeId);
  if (nodeHref && node) links.push({ href: nodeHref, label: `${node.title} lessons` });

  const mapped = PYQ_TOPIC_PRACTICE_CHAPTER[topic.slug];
  const chapter = mapped
    ? PRACTICE_SUBJECTS.find((s) => s.section === mapped.section)
        ?.topics.find((t) => t.slug === mapped.topicSlug)
        ?.chapters.find((c) => c.slug === mapped.chapterSlug)
    : undefined;
  if (mapped && chapter) {
    links.push({
      href: practiceChapterHref(mapped.section, mapped.topicSlug, mapped.chapterSlug),
      label: `${chapter.name} practice questions`,
    });
  }

  if (parent) links.push({ href: pyqTopicPagePath(parent.topic.slug), label: `All ${parent.name} past-paper questions` });
  links.push({ href: PYQ_TOPIC_PRACTICE, label: PYQ_TOPIC_CRUMB_NAME });
  links.push({ href: PYQ_INDEX, label: "Full past papers" });
  return links;
}

export function summarisePyqTopic(topic: PyqTopic, counts: PyqTopicPaperCounts): PyqTopicSummary {
  const byPaper = counts[topic.slug] ?? {};
  const years = pyqTopicYearPapers(byPaper);
  const span = pyqTopicSpan(years);
  const name = pyqTopicPageName(topic);
  const parentTopic = pyqTopicParent(topic);
  const parent = parentTopic ? related(counts, parentTopic) : undefined;
  return {
    topic,
    name,
    years,
    span,
    pages: pyqTopicPagePapers(byPaper),
    parent,
    children: pyqTopicChildren(topic).map((t) => related(counts, t)),
    title: `CAT ${name} Previous Year Questions (${formatYearSpan(span)}) with Solutions`,
    links: studyLinks(topic, parent),
  };
}

/** The topic's summary, or null for an unknown slug or a topic with no question to show. */
export async function loadPyqTopicSummary(topicSlug: string): Promise<PyqTopicSummary | null> {
  const topic = getPyqTopic(topicSlug);
  if (!topic) return null;
  const summary = summarisePyqTopic(topic, await fetchPyqTopicPaperCounts());
  return summary.span.total > 0 ? summary : null;
}

export function pyqTopicPageTitle(summary: PyqTopicSummary, pageIndex: number): string {
  return pageIndex > 0 ? `${summary.title} – Page ${pageIndex + 1}` : summary.title;
}

export function pyqTopicPageUrl(topicSlug: string, pageIndex: number): string {
  return `${ENV.SITE_URL}${pyqTopicPagePath(topicSlug, pageIndex)}`;
}

export function pyqTopicPageDescription({ name, span, years, pages }: PyqTopicSummary, pageIndex: number): string {
  const [latest] = years;
  const lead = pageIndex > 0 ? `Page ${pageIndex + 1} of ${pages.length}. ` : "";
  return `${lead}All ${span.total} CAT ${name} questions from the ${span.papers} papers of ${formatYearSpan(span)}, newest first, each with its answer and explanation. CAT ${latest.year} had ${latest.total}.`;
}

// Each page is its own canonical: they hold different questions, so none duplicates another.
export function pyqTopicMetadata(summary: PyqTopicSummary, pageIndex: number): Metadata {
  const title = pyqTopicPageTitle(summary, pageIndex);
  const description = pyqTopicPageDescription(summary, pageIndex);
  return {
    title,
    description,
    alternates: { canonical: pyqTopicPageUrl(summary.topic.slug, pageIndex) },
    openGraph: { title, description },
    twitter: { title, description },
  };
}
