// StreakDemo — the Daily Dose streak demo: a week of stops filling in as the count ticks up to today (P018)
"use client";

import StreakRun from "@/app/cat-prep/components/StreakRun";
import { stepStyle, useDemoStep, type DemoProps } from "./demoMotion";
import { SAMPLE_STREAK } from "./sampleData";

const STEP_MS = 320;

export default function StreakDemo({ playing }: DemoProps) {
  const count = useDemoStep(playing, SAMPLE_STREAK, STEP_MS);
  const doneToday = count === SAMPLE_STREAK;

  return (
    <div className="fs-streak" style={stepStyle(STEP_MS)}>
      <p className="nk-dd-streak__count">
        <span className="nk-dd-streak__figure">{count}</span>
        <span className="nk-dd-streak__unit">{count === 1 ? "day" : "days"} in a row</span>
      </p>
      <StreakRun streak={SAMPLE_STREAK} doneToday numbered />
      <p className="nk-dd-streak__today" data-done={doneToday}>
        {doneToday ? "Today's set is done" : "Today's set is still open"}
      </p>
    </div>
  );
}
