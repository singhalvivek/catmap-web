// page — /cat-prep/practice/pyq-by-topic/[topicSlug]: one CAT or XAT topic's past-paper questions with solutions, its counts and FAQ; the first of its pages
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ALL_PYQ_TOPICS } from "@/constants/pyqTopics";
import PyqTopicPageView from "../PyqTopicPageView";
import { loadPyqTopicSummary, pyqTopicMetadata } from "../pyqTopicPage";

type Props = { params: Promise<{ topicSlug: string }> };

export function generateStaticParams() {
  return ALL_PYQ_TOPICS.map((t) => ({ topicSlug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topicSlug } = await params;
  const summary = await loadPyqTopicSummary(topicSlug);
  return summary ? pyqTopicMetadata(summary, 0) : {};
}

export default async function PyqTopicPage({ params }: Props) {
  const { topicSlug } = await params;
  const summary = await loadPyqTopicSummary(topicSlug);
  if (!summary) notFound();
  return <PyqTopicPageView summary={summary} pageIndex={0} />;
}
