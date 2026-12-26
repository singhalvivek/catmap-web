// page — one PYQ paper as a timed three-section mock test, or one of its sections alone (?section=)
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchPyqMockTest, fetchPyqSectionTest } from "@/lib/pyqQueries";
import { SECTION_PARAM, parseSectionParam } from "@/lib/mockScope";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import PyqMockPageClient from "./PyqMockPageClient";

type Props = {
  params: Promise<{ paperSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const meta = getPyqPaper(paperSlug);
  if (!meta) return { title: "PYQ Mock Test" };
  const label = pyqPaperLabel(meta);
  const title = `${label} — Mock Test`;
  const description = `Attempt ${label} as a timed, sectioned mock test — just like the real CAT exam.`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function PyqMockPage({ params, searchParams }: Props) {
  const { paperSlug } = await params;
  const section = parseSectionParam((await searchParams)[SECTION_PARAM]);
  const meta = getPyqPaper(paperSlug);
  if (!meta) notFound();

  const test = section ? await fetchPyqSectionTest(paperSlug, section) : await fetchPyqMockTest(paperSlug);
  if (!test) notFound();

  const label = section ? `${pyqPaperLabel(meta)} · ${section}` : pyqPaperLabel(meta);
  return <PyqMockPageClient test={test} scope={{ paperSlug, section }} paperLabel={label} />;
}
