// mockResultLinks — where a mock's result screen leads: on with the plan when it was opened from there; past papers, analysis and review for a whole paper
import { MY_PLAN_PATH, PYQ_INDEX } from "@/constants/routes";
import { SECTION_PARAM, type MockScope } from "@/lib/mockScope";

type ResultLinks = { backHref: string; backLabel: string; planHref?: string; analysisHref?: string; reviewHref?: string };

/**
 * A section on its own is a starting test for the plan; analysis and review cover the whole paper, so they are left out.
 * A whole paper opened from the plan keeps its analysis and review, with the plan as the way on.
 */
export function mockResultLinks(scope: MockScope, fromPlan: boolean): ResultLinks {
  if (scope.section) {
    return { backHref: MY_PLAN_PATH, backLabel: "Back to your plan", planHref: MY_PLAN_PATH, reviewHref: `${PYQ_INDEX}/${scope.paperSlug}/mock/review?${SECTION_PARAM}=${scope.section}` };
  }
  const paper = { analysisHref: `${PYQ_INDEX}/${scope.paperSlug}/analysis`, reviewHref: `${PYQ_INDEX}/${scope.paperSlug}/mock/review` };
  if (fromPlan) return { backHref: PYQ_INDEX, backLabel: "Back to past papers", planHref: MY_PLAN_PATH, ...paper };
  return { backHref: PYQ_INDEX, backLabel: "Back to past papers", ...paper };
}
