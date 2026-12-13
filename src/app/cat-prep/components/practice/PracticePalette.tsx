// PracticePalette — question number palette for practice players; sticky column (desktop) or pinned scrolling bar (phone)
"use client";

import { useEffect, useRef } from "react";
import Scroller from "@/app/components/Scroller";

export type PillState = "unanswered" | "answered" | "correct" | "wrong" | "current";

/** The cell's data-state, read by .ed-cell in naksha.css; the current cell carries aria-current instead. */
const CELL_STATE: Record<PillState, string | undefined> = {
  unanswered: undefined,
  answered: "answered",
  correct: "correct",
  wrong: "wrong",
  current: undefined,
};

const STATE_WORD: Record<PillState, string> = {
  unanswered: "not attempted",
  answered: "answered",
  correct: "correct",
  wrong: "wrong",
  current: "current question",
};

const LEGEND: Array<{ state: PillState; label: string }> = [
  { state: "correct", label: "Correct" },
  { state: "wrong", label: "Wrong" },
  { state: "answered", label: "Answered, not checked" },
  { state: "unanswered", label: "Not attempted" },
];

type Props = {
  total: number;
  getPillState: (qNum: number) => PillState;
  currentNum: number;
  onSelect: (qNum: number) => void;
  variant: "sidebar" | "bottom-bar";
};

export function PracticePalette({ total, getPillState, currentNum, onSelect, variant }: Props) {
  const barRef = useRef<HTMLDivElement>(null);

  // Keep the current cell in view in the phone bar as the reader moves through the chapter.
  useEffect(() => {
    if (variant !== "bottom-bar") return;
    const cell = barRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    cell?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [currentNum, variant]);

  const cells = Array.from({ length: total }, (_, i) => {
    const qNum = i + 1;
    const state = getPillState(qNum);
    return (
      <button
        key={qNum}
        type="button"
        className="ed-cell"
        data-state={CELL_STATE[state]}
        aria-current={state === "current" ? "true" : undefined}
        aria-label={`Question ${qNum}, ${STATE_WORD[state]}`}
        onClick={() => onSelect(qNum)}
      >
        {qNum}
      </button>
    );
  });

  if (variant === "bottom-bar") {
    return (
      <div ref={barRef} className="np-palette-bar">
        <Scroller className="np-palette-bar__row" activeSelector='[aria-current="true"]'>
          {cells}
        </Scroller>
      </div>
    );
  }

  return (
    <div>
      <p className="np-palette__title">Questions</p>
      <div className="np-palette__grid">{cells}</div>
      <ul className="np-palette__legend">
        {LEGEND.map(({ state, label }) => (
          <li key={state}>
            <span className="ed-cell np-palette__swatch" data-state={CELL_STATE[state]} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
