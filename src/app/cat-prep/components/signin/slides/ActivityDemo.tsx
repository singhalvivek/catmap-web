// ActivityDemo — the profile demo: twelve weeks of the activity heatmap lighting up, oldest first (P018)
"use client";

import type { CSSProperties } from "react";
import { SAMPLE_ACTIVE_DAYS, SAMPLE_ACTIVITY } from "./sampleData";

const DAYS_PER_WEEK = 7;

/** No count to tick, so the lighting up is all CSS, keyed on the slide's data-active. */
export default function ActivityDemo() {
  return (
    <div className="fs-activity">
      <div className="pf-heat fs-heat">
        {SAMPLE_ACTIVITY.map((week, w) => (
          <div key={w} className="pf-week">
            {week.map((level, d) => (
              <div
                key={d}
                className={`pf-cell lvl${level}`}
                style={{ "--fs-i": w * DAYS_PER_WEEK + d } as CSSProperties}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="fs-activity__note fs-roomy">
        {SAMPLE_ACTIVE_DAYS} active days in {SAMPLE_ACTIVITY.length} weeks
      </p>
    </div>
  );
}
