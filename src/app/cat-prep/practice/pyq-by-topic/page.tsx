// page — /cat-prep/practice/pyq-by-topic: every past-paper question on one topic, from the years you pick; with nothing picked, a server-rendered topic-by-year count table
import type { Metadata } from "next";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { ENV } from "@/config/env";
import { PYQ_TOPIC_PRACTICE } from "@/constants/routes";
import { PYQ_TOPIC_CRUMB_NAME } from "@/constants/structuredData";
import PracticeHead from "../PracticeHead";
import { PYQ_TOPIC_EARLIEST_YEAR, PYQ_TOPIC_LATEST_YEAR } from "@/constants/pyqTopics";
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

type Props = {
  searchParams: Promise<{
    topic?: string | string[];
    year?: string | string[];
    page?: string | string[];
  }>;
};

const title = "CAT Previous Year Questions by Topic";
const description = `Practise real CAT questions one topic at a time — Arithmetic, Algebra, Para Summary, Para Jumbles, Reading Comprehension, DILR puzzles and more — from the ${PYQ_TOPIC_EARLIEST_YEAR}–${PYQ_TOPIC_LATEST_YEAR} papers, with answers and explanations.`;

// Every selection is a query string on this one URL, so they all point search engines here.
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${ENV.SITE_URL}${PYQ_TOPIC_PRACTICE}` },
  openGraph: { title, description },
  twitter: { title, description },
};

export default async function PyqByTopicPage({ searchParams }: Props) {
  const params = await searchParams;
  const { topic, years } = parsePyqTopicSelection(params);
  const paperCounts = await fetchPyqTopicPaperCounts();

  // Pages are laid out from the counts, so only the page being read is fetched in full.
  const sizes = topic ? topicPaperSizes(paperCounts[topic.slug] ?? {}, years) : [];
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
        crumbs={[{ label: PYQ_TOPIC_CRUMB_NAME }]}
        title="Past-paper questions by topic"
        meta="Pick a topic and the years. You get every CAT question on it from those papers, with the answer and explanation after each one. Answers you give here also show up in the full paper."
      />

      <main className="np-shell">
        <PyqTopicPicker
          key={`picker:${selectionKey}`}
          counts={counts}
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
              Every topic, year by year
            </h2>
            <p className="np-topic-index__intro">
              How many questions each topic had in the CAT {PYQ_TOPIC_EARLIEST_YEAR}–{PYQ_TOPIC_LATEST_YEAR}{" "}
              papers, all slots together. An &ldquo;All&rdquo; row covers every question under that heading, so it is not the sum of the rows below it.
              Open a topic for its own page: every one of its questions, newest paper first, with answers and explanations.
            </p>
            <PyqTopicIndex counts={counts} />
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
