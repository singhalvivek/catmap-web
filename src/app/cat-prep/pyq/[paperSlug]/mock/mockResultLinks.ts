// mockResultLinks — where a mock's result screen leads: past papers, analysis and review for a whole paper; back to the plan for one section
import { MY_PLAN_PATH, PYQ_INDEX } from "@/constants/routes";
import type { MockScope } from "@/lib/mockScope";

type ResultLinks = { backHref: string; backLabel: string; analysisHref?: string; reviewHref?: string };

/** A section on its own is a starting test for the plan; analysis and review cover the whole paper, so they are left out. */
export function mockResultLinks(scope: MockScope): ResultLinks {
  if (scope.section) return { backHref: MY_PLAN_PATH, backLabel: "Back to your plan" };
  return {
    backHref: PYQ_INDEX,
    backLabel: "Back to past papers",
    analysisHref: `${PYQ_INDEX}/${scope.paperSlug}/analysis`,
    reviewHref: `${PYQ_INDEX}/${scope.paperSlug}/mock/review`,
  };
}
