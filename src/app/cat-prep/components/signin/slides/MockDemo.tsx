// MockDemo — the PYQ mock demo: a paper's score counting up, accuracy bars growing per section and an approximate percentile (P018)
"use client";

import LineBullet from "@/app/components/LineBullet";
import { SUBJECT_LINE } from "@/app/cat-prep/lib/subjectMeta";
import { estimatePercentile } from "@/constants/catPercentiles";
import { stepStyle, useDemoStep, type DemoProps } from "./demoMotion";
import { SAMPLE_MOCK } from "./sampleData";

const STEPS = 12;
const STEP_MS = 90;

const PERCENTILE = estimatePercentile(SAMPLE_MOCK.paperSlug, SAMPLE_MOCK.score, SAMPLE_MOCK.maxScore).value;

export default function MockDemo({ playing }: DemoProps) {
  const step = useDemoStep(playing, STEPS, STEP_MS);
  const score = Math.round((SAMPLE_MOCK.score * step) / STEPS);

  return (
    <div className="fs-mock" style={stepStyle(STEP_MS)}>
      <p className="fs-mock__paper fs-roomy">{SAMPLE_MOCK.paper}, timed</p>
      <p className="fs-mock__score">
        <span className="fs-figure">{score}</span>
        <span className="fs-unit">/ {SAMPLE_MOCK.maxScore}</span>
        {PERCENTILE !== null && <span className="fs-mock__pct">≈ {PERCENTILE} percentile</span>}
      </p>
      <ul className="fs-bars">
        {SAMPLE_MOCK.sections.map((section) => (
          <li key={section.subjectId} className="fs-bars__row" data-line={SUBJECT_LINE[section.subjectId]}>
            <LineBullet subjectId={section.subjectId} size="sm" labelled={false} />
            <span className="fs-bar">
              <span className="fs-bar__fill" style={{ width: `${section.accuracy}%` }} />
            </span>
            <span className="fs-bars__fig">{section.accuracy}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
