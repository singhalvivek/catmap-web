// page — /cat-prep/practice/pyq-by-topic/[topicSlug]/page/[pageNumber]: the second and later pages of one topic's past-paper questions
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { parseTopicPageNumber } from "@/lib/pyqTopicQuery";
import PyqTopicPageView from "../../../PyqTopicPageView";
import { loadPyqTopicSummary, pyqTopicMetadata, type PyqTopicSummary } from "../../../pyqTopicPage";

type Props = { params: Promise<{ topicSlug: string; pageNumber: string }> };

// The parent segment generates each topic; this one adds its pages after the first.
export async function generateStaticParams({ params }: { params: { topicSlug: string } }) {
  const summary = await loadPyqTopicSummary(params.topicSlug);
  return (summary?.pages.slice(1) ?? []).map((_, i) => ({ pageNumber: String(i + 2) }));
}

async function resolve(params: Props["params"]): Promise<{ summary: PyqTopicSummary; pageIndex: number } | null> {
  const { topicSlug, pageNumber } = await params;
  const summary = await loadPyqTopicSummary(topicSlug);
  const pageIndex = summary ? parseTopicPageNumber(pageNumber, summary.pages.length) : null;
  return summary && pageIndex !== null ? { summary, pageIndex } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = await resolve(params);
  return resolved ? pyqTopicMetadata(resolved.summary, resolved.pageIndex) : {};
}

export default async function PyqTopicNumberedPage({ params }: Props) {
  const resolved = await resolve(params);
  if (!resolved) notFound();
  return <PyqTopicPageView summary={resolved.summary} pageIndex={resolved.pageIndex} />;
}
