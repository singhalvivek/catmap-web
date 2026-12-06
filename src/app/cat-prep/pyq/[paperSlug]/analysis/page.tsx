// page — the signed-in user's analysis of their mock attempt on this paper
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { fetchPyqMockReviewTest } from "@/lib/pyqQueries";
import PyqMockAnalysisPageClient from "./PyqMockAnalysisPageClient";

type Props = { params: Promise<{ paperSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  return {
    title: meta ? `${pyqPaperLabel(meta)} — Mock Analysis` : "Mock Analysis",
    robots: { index: false, follow: false },
  };
}

export default async function PyqMockAnalysisPage({ params }: Props) {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  if (!meta) notFound();

  // The solved questions + explanations, so the analysis can show each solution inline.
  const reviewTest = await fetchPyqMockReviewTest(paperSlug);

  return (
    <PyqMockAnalysisPageClient
      paperSlug={paperSlug}
      paperLabel={pyqPaperLabel(meta)}
      reviewTest={reviewTest}
    />
  );
}
