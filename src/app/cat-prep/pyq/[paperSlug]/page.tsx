// page — one PYQ paper, server-rendered with its facts, source, every question and solution, and links to its sections and print view
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchPyqPaperSolutions } from "@/lib/pyqQueries";
import { PYQ_PAPERS, pyqPaperLabel, pyqPaperSearchName, pyqPaperTitle } from "@/constants/pyqPapers";
import { pyqOfficialFaq } from "@/constants/pyqSource";
import { LEARN_INDEX, PYQ_INDEX, pyqPaperMockPath, pyqPaperPath, pyqPaperPrintPath } from "@/constants/routes";
import { SECTION_TIPS } from "@/constants/catPrepGuide";
import { ENV } from "@/config/env";
import { CONTENT_DATES } from "@/constants/contentDates";
import type { PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import Header from "@/app/cat-prep/components/Header";
import CitationAnchor from "@/app/components/CitationAnchor";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { buildPyqAnchor } from "@/lib/citationAnchor";
import { buildBreadcrumbSchema, buildQuizSchema, pyqCrumbs } from "@/lib/structuredData";
import PyqPaperReader from "./PyqPaperReader";
import PyqPaperFacts from "./PyqPaperFacts";
import PyqSectionLinks from "./PyqSectionLinks";

type Props = { params: Promise<{ paperSlug: string }> };

export function generateStaticParams() {
  return PYQ_PAPERS.map((p) => ({ paperSlug: p.slug }));
}

// Shared by the metadata and the Quiz JSON-LD, so the two cannot describe the paper differently.
function paperCopy(paper: PyqSolvedPaper) {
  const name = pyqPaperSearchName(paper);
  const questionCount = paper.sections.reduce((sum, s) => sum + s.questions.length, 0);
  return {
    title: pyqPaperTitle(paper),
    description: `All ${questionCount} questions from the ${name} paper with the answer key and a worked explanation for each. Solve them online free, take the paper as a timed mock, or save it as a PDF.`,
    // Only the sections this paper has questions in: a paper missing one must not claim it.
    teaches: SECTION_TIPS.filter((tip) =>
      paper.sections.some((s) => s.name === tip.section && s.questions.length > 0)
    ).map((tip) => tip.full),
    questionCount,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const paper = await fetchPyqPaperSolutions(paperSlug);
  if (!paper) return { title: "PYQ Paper" };
  const { title, description } = paperCopy(paper);
  // Absolute: with the " | StudyNaksha" suffix the title runs past what a results page shows.
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `${ENV.SITE_URL}${pyqPaperPath(paperSlug)}` },
    openGraph: { title: { absolute: title }, description },
    twitter: { title: { absolute: title }, description },
  };
}

export default async function PyqPaperPage({ params }: Props) {
  const { paperSlug } = await params;
  const paper = await fetchPyqPaperSolutions(paperSlug);
  if (!paper) notFound();

  const label = pyqPaperLabel(paper);
  const { title, description, teaches, questionCount: totalQuestions } = paperCopy(paper);
  const pageUrl = `${ENV.SITE_URL}${pyqPaperPath(paperSlug)}`;
  const anchor = buildPyqAnchor({
    searchName: pyqPaperSearchName(paper),
    sections: paper.sections.map((s) => ({ name: s.name, questionCount: s.questions.length })),
  });
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [...pyqCrumbs(ENV.SITE_URL), { name: label, url: pageUrl }]),
    buildQuizSchema({
      siteUrl: ENV.SITE_URL,
      name: title,
      description,
      url: pageUrl,
      teaches,
      dates: CONTENT_DATES.papers,
    }),
  ];

  return (
    <div>
      <JsonLd data={jsonLd} />
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <ol className="nk-crumbs">
            <li>
              <Link href={LEARN_INDEX}>Syllabus</Link>
            </li>
            <li>
              <Link href={PYQ_INDEX}>Past papers</Link>
            </li>
            <li aria-current="page">{label}</li>
          </ol>
          {/* The heading carries the searched phrase too, like the title; the crumb keeps the short label. */}
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">
            {totalQuestions} questions, each with its answer and a worked explanation. Answer as
            you go; nothing here needs an account.
          </p>
          <ContentUpdated dates={CONTENT_DATES.papers} />
          <div className="nk-head__actions">
            <Link href={pyqPaperMockPath(paperSlug)} className="ed-btn" data-weight="primary">
              Take it as a timed mock
            </Link>
            <Link href={pyqPaperPrintPath(paperSlug)} className="ed-btn" data-weight="secondary" prefetch={false}>
              Download as PDF
            </Link>
          </div>
          <PyqSectionLinks paper={paper} />
        </div>
      </header>

      <PyqPaperFacts paper={paper} />

      <CitationAnchor content={{ ...anchor, faqs: [...anchor.faqs, pyqOfficialFaq(paper)] }} />

      <div className="nk-pp-reader">
        <PyqPaperReader paper={paper} />
      </div>
    </div>
  );
}
