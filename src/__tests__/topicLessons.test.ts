// topicLessons.test — a plan topic's learn steps: its lesson page, then a worked example where lessons are thin
import { describe, expect, it } from "vitest";
import { lessonHref, learnSteps } from "@/lib/topicLessons";

describe("learnSteps", () => {
  it("gives a Quant topic its lesson page, with its video count", () => {
    const steps = learnSteps("percentages");
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ href: "/cat-prep/arithmetic/percentages" });
    expect(steps[0].title).toMatch(/^Learn Percentages · \d+ short video lessons$/);
  });

  it("adds a worked example after a DILR or VARC topic's lessons", () => {
    expect(learnSteps("arrangements").map((s) => s.href)).toEqual(["/cat-prep/logical-reasoning/arrangements", "/cat-prep/plan/example/arrangements"]);
    expect(learnSteps("para-jumbles").at(-1)?.href).toBe("/cat-prep/plan/example/para-jumbles");
  });

  it("falls back to a worked example alone for a topic with no lesson page, and nothing for an unknown topic", () => {
    expect(learnSteps("quant-based-lr")).toEqual([{ title: "Quant-based LR · a worked example", href: "/cat-prep/plan/example/quant-based-lr" }]);
    expect(learnSteps("nope")).toEqual([]);
    expect(lessonHref("percentages")).toBe("/cat-prep/arithmetic/percentages");
  });
});
