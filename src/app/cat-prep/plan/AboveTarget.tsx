// AboveTarget — when recent tests already reach the target: what they stand for, and one tap to aim higher or keep the target
"use client";

import type { GoalPlan } from "@/app/cat-prep/models/learner";
import type { PlanSettingsPatch } from "@/lib/planSettingsInput";

export default function AboveTarget({
  above,
  target,
  onApply,
  onKeep,
}: {
  above: NonNullable<GoalPlan["aboveTarget"]>;
  target: number;
  onApply: (change: PlanSettingsPatch) => void;
  onKeep: () => void;
}) {
  return (
    <div className="pl-fit pl-above" data-fits="above" role="status">
      <p>
        You are above your target: your tests, with your practice since, count as about {Math.round(above.percentile * 10) / 10} percentile
        {above.suggestions.length > 0 ? ". Aim higher?" : ", as high as the plan goes. Keep it up."}
      </p>
      <div className="pl-fit__options">
        {above.suggestions.map((p) => (
          <button key={p} type="button" className="ed-btn" data-weight="primary" onClick={() => onApply({ targetPercentile: p })}>
            Aim for {p}
          </button>
        ))}
        <button type="button" className="ed-btn" data-weight="secondary" onClick={onKeep}>
          Keep {target}
        </button>
      </div>
    </div>
  );
}
