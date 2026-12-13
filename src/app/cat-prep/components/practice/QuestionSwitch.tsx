// QuestionSwitch — the short question row of an RC passage or DILR set, as palette cells with their state
import type { AnswerState } from "./answerState";

const CELL_STATE: Record<AnswerState, string | undefined> = {
  unanswered: undefined,
  answered: "answered",
  correct: "correct",
  wrong: "wrong",
};

export default function QuestionSwitch({
  numbers,
  current,
  stateOf,
  onSelect,
}: {
  numbers: number[];
  current: number;
  /** Where each question stands, ignoring which one is showing. */
  stateOf: (num: number) => AnswerState;
  onSelect: (num: number) => void;
}) {
  return (
    <div className="np-qswitch" role="group" aria-label="Questions">
      {numbers.map((num) => {
        const state = stateOf(num);
        return (
          <button
            key={num}
            type="button"
            className="ed-cell"
            data-state={CELL_STATE[state]}
            aria-current={num === current ? "true" : undefined}
            aria-label={`Question ${num}, ${state === "unanswered" ? "not attempted" : state}`}
            onClick={() => onSelect(num)}
          >
            {num}
          </button>
        );
      })}
    </div>
  );
}
