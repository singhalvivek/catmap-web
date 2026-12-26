// topicLessons.test — a plan topic's learn steps: its lesson page, then a worked example where lessons are thin and one exists
import { describe, expect, it } from "vitest";
import { lessonHref, learnSteps } from "@/lib/topicLessons";

describe("learnSteps", () => {
  it("gives a Quant topic its lesson page, counting the videos on that page", () => {
    const steps = learnSteps("percentages", true);
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ href: "/cat-prep/arithmetic/percentages" });
    expect(steps[0].title).toMatch(/^Learn Percentages · \d+ short video lessons$/);
  });

  it("adds a worked example after a DILR or VARC topic's lessons, only when one exists", () => {
    expect(learnSteps("arrangements", true).map((s) => s.href)).toEqual(["/cat-prep/logical-reasoning/arrangements", "/cat-prep/plan/example/arrangements"]);
    expect(learnSteps("arrangements", false).map((s) => s.href)).toEqual(["/cat-prep/logical-reasoning/arrangements"]);
  });

  it("falls back to a worked example alone for a topic with no lesson page, and nothing when there is neither", () => {
    expect(learnSteps("quant-based-lr", true)).toEqual([{ title: "Quant-based LR · a worked example", href: "/cat-prep/plan/example/quant-based-lr" }]);
    expect(learnSteps("quant-based-lr", false)).toEqual([]);
    expect(learnSteps("nope", true)).toEqual([]);
  });

  it("links a lesson page for revising, never a worked example", () => {
    expect(lessonHref("percentages")).toBe("/cat-prep/arithmetic/percentages");
    expect(lessonHref("quant-based-lr")).toBeNull();
  });
});
