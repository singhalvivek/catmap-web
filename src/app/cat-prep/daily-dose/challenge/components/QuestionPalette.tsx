// QuestionPalette — the exam's numbered question grid on the shared .ed-cell primitive, with a legend
"use client";

import type { Question, VisitStatus } from "../../../models/dailyChallenge";

/* "answered" is not "correct": nothing is graded until submit, so it takes ink (the shared
   .ed-cell "answered" state), never the correct-answer green. Review stays violet, the way
   the real CAT palette marks it. */
const CELL_STATE: Record<VisitStatus, string | undefined> = {
  not_visited: undefined,
  visited: "visited",
  answered: "answered",
  marked_for_review: "review",
};

const STATUS_LABEL: Record<VisitStatus, string> = {
  not_visited: "not visited",
  visited: "visited, not answered",
  answered: "answered",
  marked_for_review: "marked for review",
};

const LEGEND: Array<{ key: VisitStatus; label: string }> = [
  { key: "answered",          label: "Answered" },
  { key: "marked_for_review", label: "Review" },
  { key: "visited",           label: "Visited" },
  { key: "not_visited",       label: "Not visited" },
];

type Props = {
  sectionName: string;
  questions: Question[];
  visitStatus: Record<string, VisitStatus>;
  currentIndex: number;
  onSelect: (idx: number) => void;
};

export default function QuestionPalette({
  sectionName,
  questions,
  visitStatus,
  currentIndex,
  onSelect,
}: Props) {
  return (
    <div>
      <p className="nk-ex-palette__title">{sectionName}</p>

      <div className="nk-ex-palette__grid">
        {questions.map((q, idx) => {
          const status = visitStatus[q.questionId] ?? "not_visited";
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={q.questionId}
              type="button"
              onClick={() => onSelect(idx)}
              className="ed-cell"
              data-state={CELL_STATE[status]}
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`Question ${idx + 1}, ${STATUS_LABEL[status]}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <ul className="nk-ex-legend">
        {LEGEND.map(({ key, label }) => (
          <li key={key}>
            <span className="ed-cell nk-ex-legend__cell" data-state={CELL_STATE[key]} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
