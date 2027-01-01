// page — one CAT or XAT paper as a timed three-section mock test, timed and marked by its exam's rules
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchPyqMockTest } from "@/lib/pyqQueries";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { mockMarkingNote } from "@/lib/mockScoring";
import PyqMockPageClient from "./PyqMockPageClient";

type Props = { params: Promise<{ paperSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  if (!meta) return { title: "PYQ Mock Test" };
  const label = pyqPaperLabel(meta);
  const title = `${label} — Mock Test`;
  const description = `Attempt ${label} as a timed, sectioned mock test — just like the real ${meta.exam} exam.`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function PyqMockPage({ params }: Props) {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  if (!meta) notFound();

  const test = await fetchPyqMockTest(paperSlug);
  if (!test) notFound();

  return (
    <PyqMockPageClient
      test={test}
      paperSlug={paperSlug}
      paperLabel={pyqPaperLabel(meta)}
      markingNote={mockMarkingNote(meta)}
    />
  );
}
