// PyqTopicHub — one exam's topic picker page: pick a topic and years for its questions, or with nothing picked, a server-rendered topic-by-year count table; CAT's and XAT's pages each render it
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { PyqExam } from "@/app/cat-prep/models/pyq";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { ENV } from "@/config/env";
import { PYQ_TOPIC_PICKER_PATH } from "@/constants/routes";
import { PYQ_TOPIC_PICKER_CRUMB_NAME } from "@/constants/structuredData";
import PracticeHead from "../PracticeHead";
import { pyqTopicYearRange } from "@/constants/pyqTopics";
import { fetchPyqTopicPaperCounts, fetchPyqTopicPapers } from "@/lib/pyqQueries";
import {
  countsByYear,
  paginatePyqTopicPapers,
  parsePageIndex,
  parsePyqTopicSelection,
  pyqTopicHref,
  sumPaperSizes,
  topicPaperSizes,
} from "@/lib/pyqTopicQuery";
import PyqTopicIndex from "@/app/cat-prep/components/PyqTopicIndex";
import PyqTopicPicker from "./PyqTopicPicker";
import PyqTopicSet from "./PyqTopicSet";
import { pyqTopicHeadParent } from "./pyqTopicPage";

export type PyqTopicSearchParams = Promise<{
  topic?: string | string[];
  year?: string | string[];
  page?: string | string[];
}>;

const COPY: Record<
  PyqExam,
  { title: string; description: string; heading: string; meta: string; intro: ReactNode; other: ReactNode }
> = {
  CAT: {
    title: "CAT Previous Year Questions by Topic",
    description: `Practise real CAT questions one topic at a time — Arithmetic, Algebra, Para Summary, Para Jumbles, Reading Comprehension, DILR puzzles and more — from the ${pyqTopicYearRange("CAT")} papers, with answers and explanations.`,
    heading: "Past-paper questions by topic",
    meta: "Pick a topic and the years. You get every CAT question on it from those papers, with the answer and explanation after each one. Answers you give here also show up in the full paper.",
    intro: (
      <>
        How many questions each topic had in the CAT {pyqTopicYearRange("CAT")} papers, all slots together. An
        &ldquo;All&rdquo; row covers every question under that heading, so it is not the sum of the rows below it. Open a
        topic for its own page: every one of its questions, newest paper first, with answers and explanations.
      </>
    ),
    other: (
      <>
        Preparing for XAT too? <Link href={PYQ_TOPIC_PICKER_PATH.XAT}>{PYQ_TOPIC_PICKER_CRUMB_NAME.XAT}</Link> has the
        same picker for XAT&apos;s papers, Decision Making included.
      </>
    ),
  },
  XAT: {
    title: "XAT Previous Year Questions by Topic",
    description: `Practise real XAT questions one topic at a time — Decision Making, Critical Reasoning, Reading Comprehension, Arithmetic, Data Interpretation and more — from the XAT ${pyqTopicYearRange("XAT")} papers, with answers and explanations.`,
    heading: "XAT questions by topic",
    meta: "Pick a topic and the years. You get every XAT question on it from those papers, with the answer and explanation after each one. Answers you give here also show up in the full paper.",
    intro: (
      <>
        How many questions each topic had in the XAT {pyqTopicYearRange("XAT")} papers, one paper a year. Each question
        sits under one topic. Open a topic for its own page: every one of its questions, newest paper first, with answers
        and explanations.
      </>
    ),
    other: (
      <>
        Preparing for CAT too? <Link href={PYQ_TOPIC_PICKER_PATH.CAT}>CAT past-paper questions by topic</Link> has the same
        picker for every CAT paper.
      </>
    ),
  },
};

// Every selection is a query string on the one picker URL, so they all point search engines there.
export function pyqTopicHubMetadata(exam: PyqExam): Metadata {
  const { title, description } = COPY[exam];
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}${PYQ_TOPIC_PICKER_PATH[exam]}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function PyqTopicHub({ exam, searchParams }: { exam: PyqExam; searchParams: PyqTopicSearchParams }) {
  const params = await searchParams;
  const { topic, years } = parsePyqTopicSelection(params, exam);
  const paperCounts = await fetchPyqTopicPaperCounts();
  const copy = COPY[exam];

  // Pages are laid out from the counts, so only the page being read is fetched in full.
  const sizes = topic ? topicPaperSizes(paperCounts[topic.slug] ?? {}, years, exam) : [];
  const pages = paginatePyqTopicPapers(sizes);
  const pageIndex = parsePageIndex(params.page, pages.length);
  const pageSizes = pages[pageIndex] ?? [];
  const papers = topic
    ? await fetchPyqTopicPapers(topic, years, pageSizes.map((p) => p.paperSlug))
    : [];
  const firstQuestion = sumPaperSizes(pages.slice(0, pageIndex).flat()) + 1;

  // Remounts the picker on every new selection, and the set on every page too, so
  // neither carries state (an open picker, a stale MathJax pass) over from before.
  const selectionKey = `${topic?.slug ?? ""}:${years.join(",")}`;
  const counts = countsByYear(paperCounts);

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <Header />

      <PracticeHead
        parent={pyqTopicHeadParent(exam)}
        crumbs={[{ label: PYQ_TOPIC_PICKER_CRUMB_NAME[exam] }]}
        title={copy.heading}
        meta={copy.meta}
      />

      <main className="np-shell">
        <PyqTopicPicker
          key={`picker:${selectionKey}`}
          counts={counts}
          exam={exam}
          initialTopic={topic?.slug ?? null}
          initialYears={years}
          collapsed={papers.length > 0}
        />
        {topic && years.length > 0 ? (
          <PyqTopicSet
            key={`set:${selectionKey}:${pageIndex}`}
            topic={topic}
            years={years}
            papers={papers}
            page={{
              index: pageIndex,
              hrefs: pages.map((_, i) => pyqTopicHref(topic.slug, years, i)),
              firstQuestion,
              lastQuestion: firstQuestion + sumPaperSizes(pageSizes) - 1,
              totalQuestions: sumPaperSizes(sizes),
            }}
          />
        ) : (
          // In the HTML itself, not behind the picker's script, so crawlers and readers
          // without JavaScript still see every topic and how often it has come up.
          <section className="np-topic-index__wrap" aria-labelledby="pyq-topic-index">
            <h2 id="pyq-topic-index" className="np-topic-index__heading">
              Every {exam} topic, year by year
            </h2>
            <p className="np-topic-index__intro">{copy.intro}</p>
            <PyqTopicIndex counts={counts} exam={exam} />
            <p className="np-topic-index__intro np-topic-index__other">{copy.other}</p>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
