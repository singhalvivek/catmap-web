// page — one section of a paper (CAT slot papers: /varc, /dilr, /quant; XAT: /valr, /dm, /qadi), server-rendered with its questions and solutions
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchPyqPaperSolutions } from "@/lib/pyqQueries";
import {
  ALL_PYQ_PAPERS,
  PYQ_SECTION_PAGES,
  getPyqPaper,
  hasSectionPages,
  pyqPaperLabel,
  pyqPaperSearchName,
  pyqSectionBySlug,
  pyqSectionSearchName,
  pyqSectionTitle,
  pyqSectionsOf,
} from "@/constants/pyqPapers";
import { LEARN_INDEX, PYQ_HUB_PATH, pyqPaperPath, pyqSectionPath } from "@/constants/routes";
import { ENV } from "@/config/env";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import { CONTENT_DATES } from "@/constants/contentDates";
import { PYQ_EXAM_SCHEMA_NAME, PYQ_HUB_CRUMB_NAME } from "@/constants/structuredData";
import type { PyqSection, PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import Header from "@/app/cat-prep/components/Header";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { anyExplained, countQuestionTypes } from "@/lib/pyqPresentation";
import { buildBreadcrumbSchema, buildQuizSchema, pyqCrumbs } from "@/lib/structuredData";
import PyqPaperReader from "../PyqPaperReader";
import PyqSectionLinks from "../PyqSectionLinks";

type Props = { params: Promise<{ paperSlug: string; section: string }> };

// Only the paper's own three section slugs exist here. Anything else 404s rather than rendering, and the
// static siblings (mock, analysis, print) still win their own segment names.
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_PYQ_PAPERS.filter(hasSectionPages).flatMap((p) =>
    pyqSectionsOf(p).map((section) => ({ paperSlug: p.slug, section: PYQ_SECTION_PAGES[section].slug }))
  );
}

async function loadSection(
  paperSlug: string,
  sectionSlug: string
): Promise<{ paper: PyqSolvedPaper; section: PyqSection } | null> {
  const meta = getPyqPaper(paperSlug);
  const section = meta && pyqSectionBySlug(meta.exam, sectionSlug);
  if (!meta || !section || !hasSectionPages(meta)) return null;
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
  const explained = anyExplained(questions);
  // XAT asks only multiple-choice questions, so a type split would read "(21 MCQ, 0 TITA)".
  const typeSplit = paper.exam === "XAT" ? "all multiple choice" : `${types.mcq} MCQ, ${types.tita} TITA`;
  return {
    title: pyqSectionTitle(paper, section),
    description: `All ${questions.length} ${PYQ_SECTION_PAGES[section].name} questions from the ${pyqPaperSearchName(paper)} paper (${typeSplit}), each with its answer key${explained ? " and a worked explanation" : ""}. Free to read, no sign-up.`,
    teaches: [PYQ_SECTION_PAGES[section].full],
    questionCount: questions.length,
    typeSplit,
    explained,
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
  const { title, description, teaches, questionCount, typeSplit, explained } = sectionCopy(paper, section);
  const paperUrl = `${ENV.SITE_URL}${pyqPaperPath(paperSlug)}`;
  const pageUrl = `${ENV.SITE_URL}${pyqSectionPath(paperSlug, sectionSlug)}`;
  const sectionName = PYQ_SECTION_PAGES[section].short;
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...pyqCrumbs(ENV.SITE_URL, paper.exam),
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
      examName: PYQ_EXAM_SCHEMA_NAME[paper.exam],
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
              <Link href={PYQ_HUB_PATH[paper.exam]}>{PYQ_HUB_CRUMB_NAME[paper.exam]}</Link>
            </li>
            <li>
              <Link href={pyqPaperPath(paperSlug)}>{label}</Link>
            </li>
            <li aria-current="page">{sectionName}</li>
          </ol>
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">
            The {questionCount} {pyqSectionSearchName(paper, section)} questions ({typeSplit}), each with its answer
            {explained ? " and a worked explanation" : " key"}. Answer as you go; nothing here needs an account.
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
