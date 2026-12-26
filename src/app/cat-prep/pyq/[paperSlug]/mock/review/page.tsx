// page — question-by-question review of a submitted PYQ mock attempt, or of one section taken on its own (?section=)
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchPyqMockReviewTest } from "@/lib/pyqQueries";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import PyqMockReviewPageClient from "./PyqMockReviewPageClient";
import { parseSectionParam, SECTION_PARAM } from "@/lib/mockScope";

type Props = { params: Promise<{ paperSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  if (!meta) return { title: "PYQ Mock Review" };
  const label = pyqPaperLabel(meta);
  return { title: `${label} — Mock Review` };
}

export default async function PyqMockReviewPage({ params, searchParams }: Props) {
  const { paperSlug } = await params;
  const section = parseSectionParam((await searchParams)[SECTION_PARAM]);
  const meta = getPyqPaper(paperSlug);
  if (!meta) notFound();

  const paper = await fetchPyqMockReviewTest(paperSlug);
  if (!paper) notFound();
  // A sectional's result holds that section alone, so its review shows that section's questions alone.
  const test = section ? { ...paper, sections: paper.sections.filter((s) => s.name === section) } : paper;
  if (test.sections.length === 0) notFound();

  return <PyqMockReviewPageClient test={test} scope={{ paperSlug, section }} paperLabel={pyqPaperLabel(meta)} />;
}
