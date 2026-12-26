// planView — pure: boils the whole plan down to the one next step shown on other pages
import type { MyPlanResponse, NextStep } from "@/app/cat-prep/models/learner";
import { trackStatus } from "./progressPath";

export function toNextStep(plan: MyPlanResponse): NextStep {
  const { settings, baseline, goal, upNext, progress } = plan;
  const testsDone = baseline.sections.filter((s) => s.result).length;
  const base = { goalPercentile: settings?.targetPercentile ?? null, nowPercentile: null, status: null, testsDone };
  if (!settings) return { ...base, state: "setup", item: null };

  if (!baseline.complete) {
    const next = baseline.sections.find((s) => !s.result && s.href);
    const item = next?.href
      ? { kind: "sectional" as const, topicKey: null, title: `${next.section} sectional · 40 minutes`, why: `${testsDone} of 3 done`, href: next.href }
      : null;
    return { ...base, state: "baseline", item };
  }

  const nowPercentile = goal?.nowPercentile ?? null;
  if (!settings.strategy) return { ...base, state: "strategy", item: null, nowPercentile };
  return {
    ...base,
    state: "ready",
    item: upNext[0] ?? null,
    nowPercentile,
    status: goal && progress ? trackStatus(goal.currentMarks, progress, goal.targetMarks) : null,
  };
}
