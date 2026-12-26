// BaselineTests — the plan's second step: one timed sectional in each section, each a real CAT section the student has not seen
"use client";

import Link from "next/link";
import type { Baseline } from "@/app/cat-prep/models/learner";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import { MINUTES_PER } from "@/constants/plan";
import { startPlanTrail } from "@/app/cat-prep/lib/planTrail";

export default function BaselineTests({ baseline, fullMockHref }: { baseline: Baseline; fullMockHref: string | null }) {
  const firstOpen = baseline.sections.findIndex((s) => s.result === null);
  return (
    <>
      <ol className="pl-today">
        {baseline.sections.map((s, index) => (
          <li key={s.section} className="pl-today__item" data-done={s.result ? true : undefined}>
            <div className="pl-today__body">
              <p className="pl-today__title">{s.section} sectional</p>
              <p className="pl-today__why">
                {s.result
                  ? `Done: ${s.result.score} of ${s.result.totalMarks} marks.`
                  : s.href
                    ? `${MINUTES_PER.sectional} minutes, timed, real CAT questions you haven't seen.`
                    : "You've practised every past paper here, so there's no unseen section left to test you on."}
              </p>
            </div>
            <span className="pl-today__meta">{s.result ? "Done" : `${MINUTES_PER.sectional} min`}</span>
            {s.href ? (
              <Link
                href={s.href}
                className="ed-btn pl-today__go"
                data-weight={index === firstOpen ? "primary" : "secondary"}
                onClick={() => {
                  // The trail tells the result screen to lead back to the plan.
                  if (s.href) startPlanTrail([{ title: `${s.section} sectional`, href: s.href }], 0);
                  trackEvent(ANALYTICS_EVENT.planItemStarted, { kind: "sectional", topic: s.section, position: index + 1 });
                }}
              >
                {index === firstOpen ? "Start" : "Open"}
              </Link>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
      {fullMockHref && (
        <p className="pf-foot pl-alt">
          Have two hours?{" "}
          <Link href={fullMockHref} className="pf-link" onClick={() => startPlanTrail([{ title: "Full mock", href: fullMockHref }], 0)}>
            Take a full mock instead
          </Link>
          . It covers all three sections in one sitting.
        </p>
      )}
    </>
  );
}
