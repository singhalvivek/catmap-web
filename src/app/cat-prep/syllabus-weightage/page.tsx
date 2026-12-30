// page — /cat-prep/syllabus-weightage: how many questions each CAT topic had in the past papers, by section and year, server-rendered
import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import WeightageTable from "@/app/cat-prep/components/WeightageTable";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";
import CitationAnchor from "@/app/components/CitationAnchor";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { CURRENT_SECTIONS_SINCE } from "@/constants/catFormatHistory";
import { CONTENT_DATES } from "@/constants/contentDates";
import { PYQ_TOPIC_EARLIEST_YEAR, PYQ_TOPIC_LATEST_YEAR, PYQ_TOPIC_YEARS } from "@/constants/pyqTopics";
import { LEARN_INDEX, SYLLABUS_WEIGHTAGE_PATH } from "@/constants/routes";
import { SECTION_TIPS } from "@/constants/catPrepGuide";
import { WEIGHTAGE_PAPERS, WEIGHTAGE_YEARS } from "@/constants/topicWeightage";
import { upcomingCatYear } from "@/constants/userProfile";
import { buildWeightageAnchor } from "@/lib/citationAnchor";
import { fetchPyqTopicPaperCounts } from "@/lib/pyqQueries";
import { countsByYear, pyqWeightageSections } from "@/lib/pyqTopicQuery";
import { buildBreadcrumbSchema, buildLearningResourceSchema, catPrepCrumbs } from "@/lib/structuredData";

// The year is the coming sitting's, so the title moves on by itself once an exam has passed. The
// counts still apply to it: the sections have not changed since CURRENT_SECTIONS_SINCE.
const examYear = upcomingCatYear();
const title = `CAT Syllabus ${examYear} & Topic-wise Weightage`;
const recentRange = `${WEIGHTAGE_YEARS[0]} to ${WEIGHTAGE_YEARS[WEIGHTAGE_YEARS.length - 1]}`;
const description = `How many questions each CAT topic had in Quant, DILR and VARC, counted from the ${WEIGHTAGE_PAPERS} past papers of ${recentRange} and year by year, with every topic linked to its lessons and practice questions.`;
const pageUrl = `${ENV.SITE_URL}${SYLLABUS_WEIGHTAGE_PATH}`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: pageUrl },
  openGraph: { title, description },
  twitter: { title, description },
};

export default async function SyllabusWeightagePage() {
  const counts = countsByYear(await fetchPyqTopicPaperCounts());
  const sections = pyqWeightageSections(counts);

  const anchor = buildWeightageAnchor({
    years: WEIGHTAGE_YEARS,
    papers: WEIGHTAGE_PAPERS,
    sections: sections.map(({ label, questions, rows }) => ({
      label,
      questions,
      topics: rows.map((r) => ({ name: r.topic.name, questions: r.recent })),
    })),
  });

  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [...catPrepCrumbs(ENV.SITE_URL), { name: title, url: pageUrl }]),
    buildLearningResourceSchema({
      siteUrl: ENV.SITE_URL,
      name: title,
      description,
      url: pageUrl,
      dates: CONTENT_DATES.syllabusWeightage,
      teaches: SECTION_TIPS.map((tip) => tip.full),
    }),
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <JsonLd data={jsonLd} />
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <nav aria-label="Breadcrumb">
            <ol className="nk-crumbs">
              <li>
                <Link href={LEARN_INDEX}>CAT Prep</Link>
              </li>
              <li aria-current="page">Syllabus and weightage</li>
            </ol>
          </nav>
          <h1 className="display nk-head__title">CAT syllabus {examYear} and topic-wise weightage</h1>
          <p className="nk-head__meta">
            What the three sections ask, counted from the past papers. Every CAT since{" "}
            {CURRENT_SECTIONS_SINCE} has had the same three sections, VARC, DILR and QA, so these are the
            topics to prepare for CAT {examYear}. The counts describe past papers; they are not a forecast.
            Each topic links to its lessons and to its questions.
          </p>
          <ContentUpdated dates={CONTENT_DATES.syllabusWeightage} />
        </div>
      </header>

      <CitationAnchor content={anchor} />

      <main className="np-shell">
        <section className="np-topic-index__wrap" aria-labelledby="weightage-tables">
          <h2 id="weightage-tables" className="np-topic-index__heading">
            Every topic, ranked by recent questions
          </h2>
          <p className="np-topic-index__intro">
            The last {WEIGHTAGE_YEARS.length} years column counts the {WEIGHTAGE_PAPERS} CAT papers of{" "}
            {recentRange}, all slots together. The year columns count the {PYQ_TOPIC_YEARS.length} exam years from{" "}
            {PYQ_TOPIC_EARLIEST_YEAR} to {PYQ_TOPIC_LATEST_YEAR} that have a paper. Topics follow the tags on the
            source papers. An &ldquo;All&rdquo; row covers every question under that heading, so its
            count overlaps the rows below it and the rows do not add up to the section total.
          </p>
          {sections.map(({ section, label, questions, rows }) => (
            <WeightageTable
              key={section}
              headingId={`weightage-${section.toLowerCase()}`}
              label={label}
              subjectId={subjectIdForSection(section)}
              sectionQuestions={questions}
              recentYears={WEIGHTAGE_YEARS}
              rows={rows}
            />
          ))}
        </section>
      </main>

      <Footer />
    </div>
  );
}
