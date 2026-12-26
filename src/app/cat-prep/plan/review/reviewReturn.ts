// reviewReturn — where the review page sends the student back to: the plan, or the Daily Dose or Practice page they came from

import { DAILY_DOSE_PATH, MY_PLAN_PATH, PLAN_REVIEW_PATH, PRACTICE_INDEX } from "@/constants/routes";

/** The pages that link to the review page besides the plan, named in its `?from=`. */
export const REVIEW_FROM = { dailyDose: "daily-dose", practice: "practice" } as const;
export type ReviewFrom = (typeof REVIEW_FROM)[keyof typeof REVIEW_FROM];

const FROM_PARAM = "from";

export type ReviewReturn = { href: string; label: string };

const PLAN_RETURN: ReviewReturn = { href: MY_PLAN_PATH, label: "Back to your plan" };
const RETURNS: Record<ReviewFrom, ReviewReturn> = {
  [REVIEW_FROM.dailyDose]: { href: DAILY_DOSE_PATH, label: "Back to Daily Dose" },
  [REVIEW_FROM.practice]: { href: PRACTICE_INDEX, label: "Back to Practice" },
};

export const reviewHref = (from: ReviewFrom) => `${PLAN_REVIEW_PATH}?${FROM_PARAM}=${from}`;

/** The way back for a review page opened with this query string; anything unknown goes back to the plan. */
export function reviewReturn(search: string): ReviewReturn {
  const from = new URLSearchParams(search).get(FROM_PARAM);
  return (Object.values(REVIEW_FROM) as string[]).includes(from ?? "") ? RETURNS[from as ReviewFrom] : PLAN_RETURN;
}
