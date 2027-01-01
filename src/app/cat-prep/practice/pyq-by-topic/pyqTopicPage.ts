// pyqTopicPage — counts, copy, links and metadata for one CAT or XAT past-paper topic's own pages, shared by its first and numbered pages
import type { Metadata } from "next";
import { ENV } from "@/config/env";
import type { PyqExam, PyqTopicPaperCounts } from "@/app/cat-prep/models/pyq";
import {
  PYQ_TOPIC_SOLUTION_NOUN,
  getPyqTopic,
  pyqTopicChildren,
  pyqTopicLabel,
  pyqTopicPageName,
  pyqTopicParent,
  type PyqTopic,
} from "@/constants/pyqTopics";
import { PYQ_TOPIC_NODE } from "@/constants/topicWeightage";
import { PYQ_HUB_PATH, PYQ_TOPIC_PICKER_PATH, pyqTopicPagePath } from "@/constants/routes";
import { PYQ_HUB_CRUMB_NAME, PYQ_TOPIC_PICKER_CRUMB_NAME } from "@/constants/structuredData";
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
import { pyqTopicPracticeLink } from "@/lib/pyqTopicLinks";

/** A topic linked from another topic's page, with its questions over the offered years. */
export type RelatedPyqTopic = { topic: PyqTopic; name: string; total: number };

export type PyqTopicSummary = {
  topic: PyqTopic;
  name: string;
  /** What the crumbs call it: the name, with "XAT" in front for an XAT topic. */
  label: string;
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

// The lesson and the practice chapter for the same skill, where constants map one. The
// syllabus and practice chapters are CAT's, so an XAT topic links only to XAT pages.
function studyLinks(topic: PyqTopic, parent?: RelatedPyqTopic): AnchorLink[] {
  if (topic.exam !== "CAT") {
    return [
      { href: PYQ_TOPIC_PICKER_PATH[topic.exam], label: PYQ_TOPIC_PICKER_CRUMB_NAME[topic.exam] },
      { href: PYQ_HUB_PATH[topic.exam], label: "Full past papers" },
    ];
  }

  const links: AnchorLink[] = [];
  const nodeId = PYQ_TOPIC_NODE[topic.slug];
  const nodeHref = nodeId === undefined ? undefined : syllabusNodeHref(nodeId);
  const node = nodeId === undefined ? undefined : findNodeById(nodeId);
  if (nodeHref && node) links.push({ href: nodeHref, label: `${node.title} lessons` });

  const practice = pyqTopicPracticeLink(topic.slug);
  if (practice) links.push(practice);

  if (parent) links.push({ href: pyqTopicPagePath(parent.topic.slug), label: `All ${parent.name} past-paper questions` });
  links.push({ href: PYQ_TOPIC_PICKER_PATH.CAT, label: PYQ_TOPIC_PICKER_CRUMB_NAME.CAT });
  links.push({ href: PYQ_HUB_PATH.CAT, label: "Full past papers" });
  return links;
}

export function summarisePyqTopic(topic: PyqTopic, counts: PyqTopicPaperCounts): PyqTopicSummary {
  const byPaper = counts[topic.slug] ?? {};
  const years = pyqTopicYearPapers(byPaper, topic.exam);
  const span = pyqTopicSpan(years);
  const name = pyqTopicPageName(topic);
  const parentTopic = pyqTopicParent(topic);
  const parent = parentTopic ? related(counts, parentTopic) : undefined;
  return {
    topic,
    name,
    label: pyqTopicLabel(topic),
    years,
    span,
    pages: pyqTopicPagePapers(byPaper, topic.exam),
    parent,
    children: pyqTopicChildren(topic).map((t) => related(counts, t)),
    title: `${topic.exam} ${name} Previous Year Questions (${formatYearSpan(span)}) with Solutions`,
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

export function pyqTopicPageDescription({ topic, name, span, years, pages }: PyqTopicSummary, pageIndex: number): string {
  const [latest] = years;
  const { exam } = topic;
  const lead = pageIndex > 0 ? `Page ${pageIndex + 1} of ${pages.length}. ` : "";
  return `${lead}All ${span.total} ${exam} ${name} questions from the ${span.papers} papers of ${formatYearSpan(span)}, newest first, each with its ${PYQ_TOPIC_SOLUTION_NOUN}. ${exam} ${latest.year} had ${latest.total}.`;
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

/** The crumb after "CAT Prep" on an exam's topic pages: Practice holds CAT's, the XAT papers hold XAT's. */
export function pyqTopicHeadParent(exam: PyqExam): { label: string; href: string } | undefined {
  return exam === "CAT" ? undefined : { label: PYQ_HUB_CRUMB_NAME[exam], href: PYQ_HUB_PATH[exam] };
}
