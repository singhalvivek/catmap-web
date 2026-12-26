// mockResultLinks.test — a mock's result screen leads on with the plan when it was opened from there
import { describe, expect, it } from "vitest";
import { mockResultLinks } from "@/app/cat-prep/pyq/[paperSlug]/mock/mockResultLinks";

const PAPER = "cat-2025-slot-1-question-paper-solved";

describe("mockResultLinks", () => {
  it("leads a full mock opened from the plan back to it, keeping analysis and review", () => {
    expect(mockResultLinks({ paperSlug: PAPER, section: null }, true)).toMatchObject({
      planHref: "/cat-prep/plan",
      analysisHref: `/cat-prep/pyq/${PAPER}/analysis`,
      reviewHref: `/cat-prep/pyq/${PAPER}/mock/review`,
    });
  });

  it("leaves a full mock taken from past papers as it was", () => {
    expect(mockResultLinks({ paperSlug: PAPER, section: null }, false).planHref).toBeUndefined();
  });

  it("always leads a starting sectional back to the plan, with a review of that section's answers", () => {
    expect(mockResultLinks({ paperSlug: PAPER, section: "QA" }, false)).toMatchObject({
      planHref: "/cat-prep/plan",
      backHref: "/cat-prep/plan",
      reviewHref: `/cat-prep/pyq/${PAPER}/mock/review?section=QA`,
    });
  });
});
