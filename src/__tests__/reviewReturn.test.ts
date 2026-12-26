// reviewReturn.test — the review page returns to Daily Dose or Practice when it came from there, else to the plan
import { describe, expect, it } from "vitest";
import { REVIEW_FROM, reviewHref, reviewReturn } from "@/app/cat-prep/plan/review/reviewReturn";
import { DAILY_DOSE_PATH, MY_PLAN_PATH, PRACTICE_INDEX } from "@/constants/routes";

describe("reviewReturn", () => {
  it("goes back to the page that linked here", () => {
    expect(reviewReturn(`?from=${REVIEW_FROM.dailyDose}`)).toEqual({ href: DAILY_DOSE_PATH, label: "Back to Daily Dose" });
    expect(reviewReturn(new URL(reviewHref(REVIEW_FROM.practice), "https://x.test").search).href).toBe(PRACTICE_INDEX);
  });

  it("goes back to the plan from the plan, or from anything it does not know", () => {
    expect(reviewReturn("").href).toBe(MY_PLAN_PATH);
    expect(reviewReturn("?from=https://evil.test").href).toBe(MY_PLAN_PATH);
  });
});
