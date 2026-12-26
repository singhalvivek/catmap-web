// StrategyChoice — choose how to prepare: the plan's best chapters or everything, each priced in hours, or the student's own chapters in the picker
"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import { PRESET_STRATEGIES, type GoalPlan, type PlanStrategy } from "@/app/cat-prep/models/learner";
import { STRATEGY_LABEL, STUDY_SHARE } from "@/constants/plan";
import { saveMyPlan } from "@/app/cat-prep/lib/meApi";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
/** Weekly hours the topic work needs until CAT, with time for mocks and reviews on top (STUDY_SHARE). */
const perWeek = (hours: number, daysLeft: number) => `${Math.max(1, Math.round(hours / STUDY_SHARE / Math.max(1, daysLeft / 7)))} h`;

export default function StrategyChoice({
  user,
  goal,
  current,
  onSaved,
  onCancel,
  onPickOwn,
}: {
  user: User;
  goal: GoalPlan;
  current: PlanStrategy | null;
  onSaved: () => void;
  onCancel?: () => void;
  /** Opens the chapter picker for "My own chapters". */
  onPickOwn: () => void;
}) {
  const [saving, setSaving] = useState<PlanStrategy | null>(null);
  const [failed, setFailed] = useState(false);

  async function choose(strategy: PlanStrategy) {
    setSaving(strategy);
    setFailed(false);
    const result = await saveMyPlan(user, { strategy }).catch(() => ({ ok: false as const }));
    setSaving(null);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    trackEvent(ANALYTICS_EVENT.planSettingsSaved, { step: "strategy", strategy, first: current === null });
    onSaved();
  }

  return (
    <>
      <ul className="pl-choice">
        {PRESET_STRATEGIES.map((s) => {
          const t = goal.strategyTimes[s];
          return (
            <li key={s} className="pl-choice__item" data-current={s === current || undefined}>
              <p className="pl-today__title">{STRATEGY_LABEL[s].title}</p>
              <p className="pl-today__why">{STRATEGY_LABEL[s].detail}</p>
              <p className="pl-choice__time">
                {goal.phase === "mock"
                  ? "These last weeks are for full mocks: the chapters are what to fix between them."
                  : `About ${Math.round(t.hoursNeeded)} hours of topic work: roughly ${perWeek(t.hoursNeeded, goal.daysLeft)} a week until CAT.`}
                {!t.fits && " That is a lot to keep up."}
              </p>
              <button type="button" className="ed-btn" data-weight={s === "selective" ? "primary" : "secondary"} disabled={saving !== null} onClick={() => choose(s)}>
                {saving === s ? "Saving…" : s === current ? "Keep this" : "Choose this"}
              </button>
            </li>
          );
        })}
        <li className="pl-choice__item pl-choice__item--own" data-current={current === "custom" || undefined}>
          <p className="pl-today__title">{STRATEGY_LABEL.custom.title}</p>
          <p className="pl-today__why">{STRATEGY_LABEL.custom.detail}</p>
          {current === "custom" && (
            <p className="pl-choice__time">
              About {Math.round(goal.strategyTimes.custom.hoursNeeded)} hours of topic work: roughly{" "}
              {perWeek(goal.strategyTimes.custom.hoursNeeded, goal.daysLeft)} a week until CAT.
            </p>
          )}
          <button type="button" className="ed-btn" data-weight="secondary" disabled={saving !== null} onClick={onPickOwn}>
            {current === "custom" ? "Change my chapters" : "Pick my chapters"}
          </button>
        </li>
      </ul>
      {failed && (
        <p className="pform-error" role="alert">
          Could not save. Please try again.
        </p>
      )}
      {onCancel && (
        <button type="button" className="pf-link pl-linkbtn" onClick={onCancel}>
          Cancel
        </button>
      )}
    </>
  );
}
