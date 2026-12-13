// MCQOptions — the exam's option rows on the shared .ed-option primitive; text or image options
"use client";

import type { QuestionOption } from "../../../models/dailyChallenge";
import MathText from "./MathText";

type Props = {
  options: QuestionOption[];
  selected: number | null;
  onSelect: (index: number) => void;
};

export default function MCQOptions({ options, selected, onSelect }: Props) {
  return (
    <div className="flex flex-col gap-2">
      {options.map((opt) => {
        const isSelected = selected === opt.index;
        return (
          <button
            key={opt.index}
            type="button"
            onClick={() => onSelect(opt.index)}
            className="ed-option"
            data-state={isSelected ? "selected" : undefined}
            aria-pressed={isSelected}
          >
            <span className="ed-option__key">{String.fromCharCode(65 + opt.index)}</span>

            {opt.imageUrls.length > 0 ? (
              opt.imageUrls.map((url) => (
                /* image origin is scraper-supplied and unknown at build time */
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt={`Option ${String.fromCharCode(65 + opt.index)}`}
                  className="nk-ex-opt-img"
                />
              ))
            ) : (
              <MathText text={opt.text ?? ""} />
            )}
          </button>
        );
      })}
    </div>
  );
}
