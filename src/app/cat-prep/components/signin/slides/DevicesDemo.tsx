// DevicesDemo — the synced-answers demo: the same practice answers appearing on a laptop and then on a phone (P018)
"use client";

import LineBullet from "@/app/components/LineBullet";
import { stepStyle, useDemoStep, type DemoProps } from "./demoMotion";
import { SAMPLE_ANSWERS } from "./sampleData";

const STEP_MS = 520;

/** Correct and wrong travel with a mark and a word, never as colour alone. */
const MARK = {
  correct: { state: "correct", glyph: "✓", word: "Correct" },
  wrong: { state: "wrong", glyph: "✗", word: "Wrong" },
} as const;

function Answers({ shown }: { shown: number }) {
  return (
    <ul className="fs-answers">
      {SAMPLE_ANSWERS.map((answer, i) => {
        const mark = answer.correct ? MARK.correct : MARK.wrong;
        return (
          <li key={answer.question} className="fs-answer" data-shown={i < shown}>
            <LineBullet subjectId={answer.subjectId} size="sm" labelled={false} />
            <span className="fs-answer__q">Q{answer.question}</span>
            <span className="fs-answer__mark" data-state={mark.state}>
              {mark.glyph}
              <span className="fs-answer__word"> {mark.word}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function DevicesDemo({ playing }: DemoProps) {
  const shown = useDemoStep(playing, SAMPLE_ANSWERS.length, STEP_MS);

  return (
    <div className="fs-devices" style={stepStyle(STEP_MS)}>
      <div className="fs-laptop">
        <div className="fs-laptop__screen">
          <Answers shown={shown} />
        </div>
        <div className="fs-laptop__base" />
      </div>
      <div className="fs-phone">
        <div className="fs-phone__screen">
          <Answers shown={shown} />
        </div>
      </div>
    </div>
  );
}
