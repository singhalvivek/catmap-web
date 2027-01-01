// PyqTopicSet — a CAT or XAT topic's past-paper questions, one block per paper labelled with its exam, each answer saved against its paper
"use client";

import { useRef } from "react";
import Link from "next/link";
import type { PyqTopicPaper } from "@/app/cat-prep/models/pyq";
import type { PyqTopic } from "@/constants/pyqTopics";
import { pyqPaperLabel, pyqPaperSearchName } from "@/constants/pyqPapers";
import { pyqPaperPath } from "@/constants/routes";
import { listYears, pyqTopicYearAnchor, questionCountLabel } from "@/lib/pyqTopicQuery";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { useMathJax } from "@/app/cat-prep/lib/useMathJax";
import PyqQuestionList from "@/app/cat-prep/components/PyqQuestionList";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import Scroller from "@/app/components/Scroller";

type PyqTopicSetPage = {
  index: number;
  /** Every page's URL, in order; the set is paged when there is more than one. */
  hrefs: string[];
  /** 1-based positions of this page's first and last questions in the whole set. */
  firstQuestion: number;
  lastQuestion: number;
  totalQuestions: number;
};

// Progress is the paper's own key, the one the paper reader uses, so a question answered
// here is answered there too. That is why each paper gets its own hook.
function PaperBlock({ paper }: { paper: PyqTopicPaper }) {
  const ref = useRef<HTMLElement>(null);
  const progress = usePracticeProgress(paper.paperSlug, PRACTICE_FEATURE.pyqTopic);
  useMathJax(ref, progress.answers);
  const checked = paper.questions.filter((q) => progress.correctAnswers[q.questionNumber]).length;
  const paperHref = pyqPaperPath(paper.paperSlug);

  return (
    <section ref={ref} className="np-paper">
      <div className="np-paper__head">
        <h2 className="np-paper__title">
          {pyqPaperLabel(paper)}
          <span className="nk-tag">{questionCountLabel(paper.questions.length)}</span>
        </h2>
        <p className="np-paper__meta">
          {checked > 0 && <span className="np-paper__checked">{checked} checked</span>}
          <Link href={paperHref} className="np-paper__link">
            Full paper →
          </Link>
        </p>
      </div>
      <PyqQuestionList
        questions={paper.questions}
        progress={progress}
        anchorPrefix={`q-${paper.paperSlug}`}
        source={{ name: pyqPaperSearchName(paper), href: paperHref }}
      />
    </section>
  );
}

export default function PyqTopicSet({
  topic,
  years,
  papers,
  page,
}: {
  topic: PyqTopic;
  years: number[];
  /** This page's papers only. */
  papers: PyqTopicPaper[];
  page: PyqTopicSetPage;
}) {
  // The picker will not submit an empty selection, but a hand-typed URL can ask for one.
  if (papers.length === 0) {
    return (
      <p className="ed-empty">
        No {topic.name} questions in {topic.exam} {listYears(years)}. Add another year above.
      </p>
    );
  }

  const yearsWithPapers = years.filter((y) => papers.some((p) => p.examYear === y));
  const pageCount = page.hrefs.length;
  const isPaged = pageCount > 1;

  return (
    <div>
      {isPaged && (
        <p className="pyq-pager__range">
          Questions {page.firstQuestion}–{page.lastQuestion} of {page.totalQuestions} · page {page.index + 1} of{" "}
          {pageCount}
        </p>
      )}

      {yearsWithPapers.length > 1 && (
        <nav aria-label="Jump to year" className="sticky-under-header np-years">
          <Scroller className="np-years__row">
            {yearsWithPapers.map((year) => (
              <a key={year} href={`#${pyqTopicYearAnchor(year)}`} className="ed-chip np-years__chip">
                {year}
              </a>
            ))}
          </Scroller>
        </nav>
      )}

      {yearsWithPapers.map((year) => (
        <div key={year} id={pyqTopicYearAnchor(year)} className="np-year">
          {papers
            .filter((p) => p.examYear === year)
            .map((paper) => (
              <PaperBlock key={paper.paperSlug} paper={paper} />
            ))}
        </div>
      ))}

      {isPaged && (
        <nav aria-label="Pages" className="pyq-pager">
          {page.index > 0 && (
            <Link href={page.hrefs[page.index - 1]} rel="prev" className="ed-btn" data-weight="secondary">
              ← Previous page
            </Link>
          )}
          {/* Every page by number, so each is one link from any other, not a chain of nexts. */}
          <span className="pyq-pager__range">
            Page{" "}
            {page.hrefs.map((href, i) =>
              i === page.index ? (
                <span key={href} aria-current="page" className="pyq-pager__num">
                  {i + 1}
                </span>
              ) : (
                <Link key={href} href={href} className="pyq-pager__num" prefetch={false}>
                  {i + 1}
                </Link>
              )
            )}
          </span>
          {page.index < pageCount - 1 && (
            <Link href={page.hrefs[page.index + 1]} rel="next" className="ed-btn" data-weight="primary">
              Next page →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
