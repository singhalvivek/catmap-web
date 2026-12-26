// WorkedQuestion — one past-paper question read as a worked example: its options with the right one marked, or that it is typed, then the answer and solution, all open
"use client";

import type { ReviewContent, ReviewOption } from "@/app/cat-prep/models/review";
import { PracticeOptionButton } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import ReviewContentView from "../../review/ReviewContentView";

// The options are shown, not answered: nothing happens on a press.
const READ_ONLY = () => {};

export default function WorkedQuestion({
  heading,
  source,
  question,
  options,
  answer,
  solution,
  sharedSolutionAt,
  inSet,
}: {
  heading: string;
  /** The paper it is from, when no passage or set above already says so. */
  source: string | null;
  question: ReviewContent;
  /** The choices of an MCQ; null for a typed answer. */
  options: ReviewOption[] | null;
  answer: string;
  solution: ReviewContent | null;
  /** The question whose solution this one shares (a DILR set's one write-up), shown there instead of repeated here. */
  sharedSolutionAt: number | null;
  /** Under a passage or set, where the question reads in the players' compact type. */
  inSet: boolean;
}) {
  return (
    <article className="nk-pq">
      <h2 className="nk-pq__num">{heading}</h2>
      {source && <p className="pf-hint rv-when">{source}</p>}

      <div className="np-qtext">
        <ReviewContentView content={question} textClass={inSet ? "rv-para np-qtext--compact" : "rv-para"} />
      </div>

      {options ? (
        <div className="np-options">
          {options.map((o) => (
            <PracticeOptionButton key={o.key} label={o.key} state={o.key === answer ? "correct" : "idle"} disabled onClick={READ_ONLY}>
              <ReviewContentView content={o.content} inline />
            </PracticeOptionButton>
          ))}
        </div>
      ) : (
        <p className="pf-hint">No options: the answer is typed in.</p>
      )}

      <section className="np-solution" aria-label="Solution">
        <h3 className="np-solution__title">
          Answer: <span className="nk-pq__key">{answer}</span>
        </h3>
        {sharedSolutionAt !== null ? (
          <p className="np-solution__text">The worked solution for the set follows question {sharedSolutionAt}.</p>
        ) : solution ? (
          <ReviewContentView content={solution} textClass="np-solution__text" />
        ) : (
          <p className="np-solution__text np-solution__text--none">No explanation is available for this question.</p>
        )}
      </section>
    </article>
  );
}
