// page — one PYQ paper, server-rendered with every question and solution
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchPyqPaperSolutions } from "@/lib/pyqQueries";
import { PYQ_PAPERS, pyqPaperLabel, pyqPaperSearchName } from "@/constants/pyqPapers";
import { SECTION_TIPS } from "@/constants/catPrepGuide";
import { ENV } from "@/config/env";
import type { PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import Header from "@/app/cat-prep/components/Header";
import CitationAnchor from "@/app/components/CitationAnchor";
import { JsonLd } from "@/app/components/JsonLd";
import { buildPyqAnchor } from "@/lib/citationAnchor";
import { buildBreadcrumbSchema, buildQuizSchema, pyqCrumbs } from "@/lib/structuredData";
import PyqPaperReader from "./PyqPaperReader";

type Props = { params: Promise<{ paperSlug: string }> };

export function generateStaticParams() {
  return PYQ_PAPERS.map((p) => ({ paperSlug: p.slug }));
}

// Shared by the metadata and the Quiz JSON-LD, so the two cannot describe the paper differently.
function paperCopy(paper: PyqSolvedPaper) {
  const name = pyqPaperSearchName(paper);
  const questionCount = paper.sections.reduce((sum, s) => sum + s.questions.length, 0);
  return {
    // "<year> <slot> question paper with solutions" is the phrase people actually search,
    // and it already matches the URL slug; the old title said "CAT" twice and never used it.
    title: `${name} Question Paper with Solutions`,
    description: `All ${questionCount} questions from the ${name} paper with answer keys and detailed explanations. Solve VARC, DILR and Quant online free, or attempt it as a timed mock.`,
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
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}/cat-prep/pyq/${paperSlug}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function PyqPaperPage({ params }: Props) {
  const { paperSlug } = await params;
  const paper = await fetchPyqPaperSolutions(paperSlug);
  if (!paper) notFound();

  const label = pyqPaperLabel(paper);
  const { title, description, teaches, questionCount: totalQuestions } = paperCopy(paper);
  const pageUrl = `${ENV.SITE_URL}/cat-prep/pyq/${paperSlug}`;
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [...pyqCrumbs(ENV.SITE_URL), { name: label, url: pageUrl }]),
    buildQuizSchema({
      siteUrl: ENV.SITE_URL,
      name: title,
      description,
      url: pageUrl,
      teaches,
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
              <Link href="/cat-prep">Syllabus</Link>
            </li>
            <li>
              <Link href="/cat-prep/pyq">Past papers</Link>
            </li>
            <li aria-current="page">{label}</li>
          </ol>
          {/* The heading carries the searched phrase too, like the title; the crumb keeps the short label. */}
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">
            {totalQuestions} questions, each with its answer and a worked explanation. Answer as
            you go; nothing here needs an account.
          </p>
          <div className="nk-head__actions">
            <Link href={`/cat-prep/pyq/${paperSlug}/mock`} className="ed-btn" data-weight="primary">
              Take it as a timed mock
            </Link>
          </div>
        </div>
      </header>

      <CitationAnchor
        content={buildPyqAnchor({
          searchName: pyqPaperSearchName(paper),
          sections: paper.sections.map((s) => ({ name: s.name, questionCount: s.questions.length })),
        })}
      />

      <div className="nk-pp-reader">
        <PyqPaperReader paper={paper} />
      </div>
    </div>
  );
}
