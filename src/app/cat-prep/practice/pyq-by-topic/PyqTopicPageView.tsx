// PyqTopicPageView — one CAT or XAT past-paper topic's own page: answer-first summary, year-by-year counts, FAQ and one page of its questions with solutions, server-rendered
import { notFound } from "next/navigation";
import Link from "next/link";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import CitationAnchor from "@/app/components/CitationAnchor";
import { JsonLd } from "@/app/components/JsonLd";
import PyqSectionBullet from "@/app/cat-prep/components/PyqSectionBullet";
import { ENV } from "@/config/env";
import { CONTENT_DATES } from "@/constants/contentDates";
import { PYQ_TOPIC_EXAM_YEARS, PYQ_TOPIC_SOLUTION_NOUN } from "@/constants/pyqTopics";
import { PYQ_TOPIC_PICKER_PATH, pyqTopicPagePath } from "@/constants/routes";
import { PYQ_EXAM_SCHEMA_NAME, PYQ_TOPIC_PICKER_CRUMB_NAME } from "@/constants/structuredData";
import { buildPyqTopicAnchor } from "@/lib/citationAnchor";
import { fetchPyqTopicPapers } from "@/lib/pyqQueries";
import { formatYearSpan, sumPaperSizes } from "@/lib/pyqTopicQuery";
import { buildBreadcrumbSchema, buildQuizSchema, pyqTopicCrumbs } from "@/lib/structuredData";
import PracticeHead from "../PracticeHead";
import PyqTopicSet from "./PyqTopicSet";
import PyqTopicYearCounts from "./PyqTopicYearCounts";
import {
  pyqTopicPageDescription,
  pyqTopicPageTitle,
  pyqTopicHeadParent,
  pyqTopicPageUrl,
  type PyqTopicSummary,
} from "./pyqTopicPage";

const YEARS_HEADING_ID = "pyq-topic-years";
const CHILDREN_HEADING_ID = "pyq-topic-children";

export default async function PyqTopicPageView({
  summary,
  pageIndex,
}: {
  summary: PyqTopicSummary;
  pageIndex: number;
}) {
  const { topic, name, label, years, span, pages, parent, children, title, links } = summary;
  const { exam } = topic;
  const examYears = PYQ_TOPIC_EXAM_YEARS[exam];
  const pageSizes = pages[pageIndex];
  if (!pageSizes) notFound();

  const papers = await fetchPyqTopicPapers(topic, examYears, pageSizes.map((p) => p.paperSlug));
  const firstQuestion = sumPaperSizes(pages.slice(0, pageIndex).flat()) + 1;
  const lastQuestion = firstQuestion + sumPaperSizes(pageSizes) - 1;
  const isFirstPage = pageIndex === 0;
  const pageName = `Page ${pageIndex + 1}`;

  const pageUrl = pyqTopicPageUrl(topic.slug, pageIndex);
  const topicCrumb = { name: label, url: pyqTopicPageUrl(topic.slug, 0) };
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...pyqTopicCrumbs(ENV.SITE_URL, topic.exam),
      topicCrumb,
      ...(isFirstPage ? [] : [{ name: pageName, url: pageUrl }]),
    ]),
    buildQuizSchema({
      siteUrl: ENV.SITE_URL,
      name: pyqTopicPageTitle(summary, pageIndex),
      description: pyqTopicPageDescription(summary, pageIndex),
      url: pageUrl,
      teaches: name,
      dates: CONTENT_DATES.papers,
      examName: PYQ_EXAM_SCHEMA_NAME[exam],
    }),
  ];

  const anchor = isFirstPage
    ? buildPyqTopicAnchor({
        name,
        exam,
        years,
        parent: parent && { name: parent.name, total: parent.total },
        children: children.map((c) => ({ name: c.name, total: c.total })),
        links,
      })
    : null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <JsonLd data={jsonLd} />
      <Header />

      <PracticeHead
        parent={pyqTopicHeadParent(topic.exam)}
        crumbs={[
          { label: PYQ_TOPIC_PICKER_CRUMB_NAME[topic.exam], href: PYQ_TOPIC_PICKER_PATH[topic.exam] },
          isFirstPage ? { label } : { label, href: pyqTopicPagePath(topic.slug) },
          ...(isFirstPage ? [] : [{ label: pageName }]),
        ]}
        title={title}
        dates={CONTENT_DATES.papers}
        bullet={<PyqSectionBullet section={topic.section} size="lg" labelled={false} />}
        meta={
          isFirstPage ? (
            <>
              Every {name} question from the {span.papers} {exam} papers of {formatYearSpan(span)}, newest paper first.
              Answer each one, then open its {PYQ_TOPIC_SOLUTION_NOUN}. Answers you give here also show up in the
              full paper.
            </>
          ) : (
            <>
              {pageName} of {pages.length}: questions {firstQuestion}–{lastQuestion} of {span.total}.{" "}
              <Link href={pyqTopicPagePath(topic.slug)}>Page 1</Link> has the year-by-year counts.
            </>
          )
        }
      />

      {anchor && <CitationAnchor content={anchor} />}

      <main className="np-shell">
        {isFirstPage && (
          <section className="np-topic-index__wrap" aria-labelledby={YEARS_HEADING_ID}>
            <h2 id={YEARS_HEADING_ID} className="np-topic-index__heading">
              {name} questions in each {exam} paper
            </h2>
            <p className="np-topic-index__intro">
              Counted from the topic tags on each paper&rsquo;s questions,{" "}
              {exam === "CAT" ? "every slot on its own" : "one paper a year"}. A count links to those questions below
              or on a later page.
            </p>
            <PyqTopicYearCounts
              exam={exam}
              topicSlug={topic.slug}
              name={name}
              headingId={YEARS_HEADING_ID}
              years={years}
              pages={pages}
            />
          </section>
        )}

        {isFirstPage && children.length > 0 && (
          <section className="np-topic-index__wrap" aria-labelledby={CHILDREN_HEADING_ID}>
            <h2 id={CHILDREN_HEADING_ID} className="np-topic-index__heading">
              Topics within {name}
            </h2>
            <p className="np-topic-index__intro">
              Each has its own page. A question can carry more than one tag, so these do not add up to the{" "}
              {span.total} above.
            </p>
            <div className="np-topic-index__scroll" role="region" aria-labelledby={CHILDREN_HEADING_ID} tabIndex={0}>
              <table className="np-topic-index__table" aria-labelledby={CHILDREN_HEADING_ID}>
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col">Questions</th>
                  </tr>
                </thead>
                <tbody>
                  {children.map((child) => (
                    <tr key={child.topic.slug}>
                      <th scope="row">
                        {child.total > 0 ? (
                          <Link href={pyqTopicPagePath(child.topic.slug)} prefetch={false}>
                            {child.name}
                          </Link>
                        ) : (
                          child.name
                        )}
                      </th>
                      <td className="np-topic-index__total" data-state={child.total === 0 ? "inert" : undefined}>
                        {child.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <PyqTopicSet
          topic={topic}
          years={examYears}
          papers={papers}
          page={{
            index: pageIndex,
            hrefs: pages.map((_, i) => pyqTopicPagePath(topic.slug, i)),
            firstQuestion,
            lastQuestion,
            totalQuestions: span.total,
          }}
        />
      </main>

      <Footer />
    </div>
  );
}
