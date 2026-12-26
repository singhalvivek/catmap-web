// planView.test — the whole plan boils down to the right one next step at each stage
import { describe, expect, it } from "vitest";
import { toNextStep } from "@/lib/planView";
import { buildLearnerState } from "@/lib/learnerModel";
import type { Baseline, GoalPlan, MyPlanResponse } from "@/app/cat-prep/models/learner";

const learner = buildLearnerState([], new Date("2026-12-25T12:00:00+05:30"));
const result = { score: 30, totalMarks: 66, at: "2026-12-20T10:00:00Z" };
const baseline = (done: number): Baseline => ({
  sections: (["VARC", "DILR", "QA"] as const).map((section, i) => ({
    section,
    result: i < done ? { section, ...result } : null,
    href: i < done ? null : `/cat-prep/pyq/p/mock?section=${section}`,
    paperLabel: i < done ? null : "CAT 2025 Slot 1",
  })),
  complete: done === 3,
});
const goal = { currentMarks: 50, nowPercentile: 88 } as GoalPlan;
const plan = (over: Partial<MyPlanResponse>): MyPlanResponse => ({
  settings: { targetPercentile: 95, strategy: "selective", pickedTopics: null },
  doneToday: { topics: [], tests: 0, reviews: 0 },
  learning: {},
  learner,
  baseline: baseline(3),
  goal,
  upNext: [{ kind: "continue", topicKey: "percentages", title: "Continue Percentages · question 4 of 20", why: "", href: "/x?q=4" }],
  progress: { start: "2026-12-01", startMarks: 40, pathEnd: "2027-10-14", history: [{ date: "2026-12-20", marks: 50 }], expectedNow: 49 },
  startingMockHref: null,
  ...over,
});

describe("toNextStep", () => {
  it("asks for a goal when there is no plan", () => {
    expect(toNextStep(plan({ settings: null })).state).toBe("setup");
  });

  it("points at the next starting test while they are the step", () => {
    const step = toNextStep(plan({ baseline: baseline(1) }));
    expect(step).toMatchObject({ state: "baseline", testsDone: 1 });
    expect(step.item?.href).toBe("/cat-prep/pyq/p/mock?section=DILR");
  });

  it("asks for an approach once the tests are in", () => {
    expect(toNextStep(plan({ settings: { targetPercentile: 95, strategy: null, pickedTopics: null } }))).toMatchObject({ state: "strategy", nowPercentile: 88 });
  });

  it("gives the first Up next item, the goal, where the student is and the status once the plan runs", () => {
    expect(toNextStep(plan({}))).toMatchObject({ state: "ready", item: { kind: "continue" }, goalPercentile: 95, nowPercentile: 88, status: "On track" });
  });
});
