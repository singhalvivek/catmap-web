// page — one section of a slot paper (/cat-prep/pyq/<paper>/varc, /dilr, /quant), server-rendered with its questions and solutions
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchPyqPaperSolutions } from "@/lib/pyqQueries";
import {
  PYQ_PAPERS,
  PYQ_SECTION_PAGES,
  getPyqPaper,
  hasSectionPages,
  pyqPaperLabel,
  pyqPaperSearchName,
  pyqSectionBySlug,
  pyqSectionSearchName,
  pyqSectionTitle,
} from "@/constants/pyqPapers";
import { LEARN_INDEX, PYQ_INDEX, pyqPaperPath, pyqSectionPath } from "@/constants/routes";
import { SECTION_TIPS } from "@/constants/catPrepGuide";
import { ENV } from "@/config/env";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import { CONTENT_DATES } from "@/constants/contentDates";
import type { PyqSection, PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import Header from "@/app/cat-prep/components/Header";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { countQuestionTypes } from "@/lib/pyqPresentation";
import { buildBreadcrumbSchema, buildQuizSchema, pyqCrumbs } from "@/lib/structuredData";
import PyqPaperReader from "../PyqPaperReader";
import PyqSectionLinks from "../PyqSectionLinks";

type Props = { params: Promise<{ paperSlug: string; section: string }> };

// Only the three section slugs exist here. Anything else 404s rather than rendering, and the
// static siblings (mock, analysis, print) still win their own segment names.
export const dynamicParams = false;

export function generateStaticParams() {
  return PYQ_PAPERS.filter(hasSectionPages).flatMap((p) =>
    Object.values(PYQ_SECTION_PAGES).map(({ slug }) => ({ paperSlug: p.slug, section: slug }))
  );
}

async function loadSection(
  paperSlug: string,
  sectionSlug: string
): Promise<{ paper: PyqSolvedPaper; section: PyqSection } | null> {
  const section = pyqSectionBySlug(sectionSlug);
  const meta = getPyqPaper(paperSlug);
  if (!section || !meta || !hasSectionPages(meta)) return null;
  const full = await fetchPyqPaperSolutions(paperSlug);
  const questions = full?.sections.find((s) => s.name === section)?.questions ?? [];
  if (!full || questions.length === 0) return null;
  // The reader shows every section it is given, so it is given just this one.
  return { paper: { ...full, sections: [{ name: section, questions }] }, section };
}

// Shared by the metadata and the Quiz JSON-LD, as on the paper page.
function sectionCopy(paper: PyqSolvedPaper, section: PyqSection) {
  const questions = paper.sections[0].questions;
  const types = countQuestionTypes(questions);
  return {
    title: pyqSectionTitle(paper, section),
    description: `All ${questions.length} ${PYQ_SECTION_PAGES[section].name} questions from the ${pyqPaperSearchName(paper)} paper (${types.mcq} MCQ, ${types.tita} TITA), each with its answer key and a worked explanation. Free to read, no sign-up.`,
    teaches: SECTION_TIPS.filter((tip) => tip.section === section).map((tip) => tip.full),
    questionCount: questions.length,
    types,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug, section: sectionSlug } = await params;
  const loaded = await loadSection(paperSlug, sectionSlug);
  if (!loaded) return { title: "PYQ Section" };
  const { title, description } = sectionCopy(loaded.paper, loaded.section);
  // Absolute, as on the paper page: the suffix would push the title past a results page's width.
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `${ENV.SITE_URL}${pyqSectionPath(paperSlug, sectionSlug)}` },
    openGraph: { title: { absolute: title }, description },
    twitter: { title: { absolute: title }, description },
  };
}

export default async function PyqSectionPage({ params }: Props) {
  const { paperSlug, section: sectionSlug } = await params;
  const loaded = await loadSection(paperSlug, sectionSlug);
  if (!loaded) notFound();
  const { paper, section } = loaded;

  const label = pyqPaperLabel(paper);
  const { title, description, teaches, questionCount, types } = sectionCopy(paper, section);
  const paperUrl = `${ENV.SITE_URL}${pyqPaperPath(paperSlug)}`;
  const pageUrl = `${ENV.SITE_URL}${pyqSectionPath(paperSlug, sectionSlug)}`;
  const sectionName = PYQ_SECTION_PAGES[section].short;
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...pyqCrumbs(ENV.SITE_URL),
      { name: label, url: paperUrl },
      { name: sectionName, url: pageUrl },
    ]),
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
            <li>
              <Link href={pyqPaperPath(paperSlug)}>{label}</Link>
            </li>
            <li aria-current="page">{sectionName}</li>
          </ol>
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">
            The {questionCount} {pyqSectionSearchName(paper, section)} questions ({types.mcq} MCQ, {types.tita}{" "}
            TITA), each with its answer and a worked explanation. Answer as you go; nothing here needs an account.
          </p>
          <ContentUpdated dates={CONTENT_DATES.papers} />
          <PyqSectionLinks paper={paper} current={section} />
        </div>
      </header>

      <div className="nk-pp-reader">
        <PyqPaperReader
          paper={paper}
          back={{ href: pyqPaperPath(paperSlug), label: "Full paper" }}
          feature={PRACTICE_FEATURE.pyqSection}
        />
      </div>
    </div>
  );
}
