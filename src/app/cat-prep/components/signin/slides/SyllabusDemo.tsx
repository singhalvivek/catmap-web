// SyllabusDemo — the syllabus demo: QA, DILR and VARC lines filling as topics are marked done (P018)
"use client";

import LineBullet from "@/app/components/LineBullet";
import { SUBJECT_LINE } from "@/app/cat-prep/lib/subjectMeta";
import { useDemoStep, type DemoProps } from "./demoMotion";
import { SAMPLE_SYLLABUS } from "./sampleData";

const STEPS = 5;
const STEP_MS = 380;

export default function SyllabusDemo({ playing }: DemoProps) {
  const step = useDemoStep(playing, STEPS, STEP_MS);

  return (
    <ul className="fs-lines">
      {SAMPLE_SYLLABUS.map((line) => {
        const done = line.from + Math.round(((line.to - line.from) * step) / STEPS);
        return (
          <li key={line.subjectId} className="fs-lines__row" data-line={SUBJECT_LINE[line.subjectId]}>
            <LineBullet subjectId={line.subjectId} labelled={false} />
            <span className="fs-bar fs-bar--line">
              <span className="fs-bar__fill" style={{ width: `${(done / line.total) * 100}%` }} />
            </span>
            <span className="fs-lines__figs">
              {done} of {line.total}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
