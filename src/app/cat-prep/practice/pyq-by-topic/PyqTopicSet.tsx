// PyqTopicSet — a topic's past-paper questions, one block per paper, each answer saved against its paper
"use client";

import { useRef } from "react";
import Link from "next/link";
import type { PyqTopicPaper } from "@/app/cat-prep/models/pyq";
import type { PyqTopic } from "@/constants/pyqTopics";
import { pyqPaperLabel } from "@/constants/pyqPapers";
import { PYQ_INDEX } from "@/constants/routes";
import { listYears, pyqTopicHref, questionCountLabel } from "@/lib/pyqTopicQuery";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { useMathJax } from "@/app/cat-prep/lib/useMathJax";
import PyqQuestionList from "@/app/cat-prep/components/PyqQuestionList";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import Scroller from "@/app/components/Scroller";

type PageInfo = {
  index: number;
  count: number;
  /** 1-based positions of this page's first and last questions in the whole set. */
  firstQuestion: number;
  lastQuestion: number;
  totalQuestions: number;
};

function yearAnchor(year: number): string {
  return `year-${year}`;
}

// Progress is the paper's own key, the one the paper reader uses, so a question answered
// here is answered there too. That is why each paper gets its own hook.
function PaperBlock({ paper }: { paper: PyqTopicPaper }) {
  const ref = useRef<HTMLElement>(null);
  const progress = usePracticeProgress(paper.paperSlug, PRACTICE_FEATURE.pyqTopic);
  useMathJax(ref, progress.answers);
  const checked = paper.questions.filter((q) => progress.correctAnswers[q.questionNumber]).length;

  return (
    <section ref={ref} className="np-paper">
      <div className="np-paper__head">
        <h2 className="np-paper__title">
          {pyqPaperLabel(paper)}
          <span className="nk-tag">{questionCountLabel(paper.questions.length)}</span>
        </h2>
        <p className="np-paper__meta">
          {checked > 0 && <span className="np-paper__checked">{checked} checked</span>}
          <Link href={`${PYQ_INDEX}/${paper.paperSlug}`} className="np-paper__link">
            Full paper →
          </Link>
        </p>
      </div>
      <PyqQuestionList
        questions={paper.questions}
        progress={progress}
        anchorPrefix={`q-${paper.paperSlug}`}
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
  page: PageInfo;
}) {
  // The picker will not submit an empty selection, but a hand-typed URL can ask for one.
  if (papers.length === 0) {
    return (
      <p className="ed-empty">
        No {topic.name} questions in CAT {listYears(years)}. Add another year above.
      </p>
    );
  }

  const yearsWithPapers = years.filter((y) => papers.some((p) => p.examYear === y));
  const isPaged = page.count > 1;

  return (
    <div>
      {isPaged && (
        <p className="pyq-pager__range">
          Questions {page.firstQuestion}–{page.lastQuestion} of {page.totalQuestions} · page {page.index + 1} of{" "}
          {page.count}
        </p>
      )}

      {yearsWithPapers.length > 1 && (
        <nav aria-label="Jump to year" className="sticky-under-header np-years">
          <Scroller className="np-years__row">
            {yearsWithPapers.map((year) => (
              <a key={year} href={`#${yearAnchor(year)}`} className="ed-chip np-years__chip">
                {year}
              </a>
            ))}
          </Scroller>
        </nav>
      )}

      {yearsWithPapers.map((year) => (
        <div key={year} id={yearAnchor(year)} className="np-year">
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
            <Link href={pyqTopicHref(topic.slug, years, page.index - 1)} className="ed-btn" data-weight="secondary">
              ← Previous page
            </Link>
          )}
          <span className="pyq-pager__range">
            Page {page.index + 1} of {page.count}
          </span>
          {page.index < page.count - 1 && (
            <Link href={pyqTopicHref(topic.slug, years, page.index + 1)} className="ed-btn" data-weight="primary">
              Next page →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
