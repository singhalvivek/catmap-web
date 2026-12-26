// reviewApi — browser calls to /api/me/reviews: today's due re-tries, and checking one
import type { User } from "firebase/auth";
import { ME_REVIEWS_API_PATH } from "@/constants/routes";
import type { ReviewGradeRequest, ReviewGradeResult, ReviewsResponse } from "@/app/cat-prep/models/review";
import { bearerHeader } from "@/app/cat-prep/lib/authedFetch";

const HTTP_CONFLICT = 409;

export async function fetchMyReviews(user: User): Promise<ReviewsResponse> {
  const res = await fetch(ME_REVIEWS_API_PATH, { headers: await bearerHeader(user) });
  if (!res.ok) throw new Error(`GET ${ME_REVIEWS_API_PATH} ${res.status}`);
  return res.json();
}

/** `notDue`: the question was already re-tried today (another tab) or has left today's list, so it is skipped. */
export type ReviewCheck = { ok: true; result: ReviewGradeResult } | { ok: false; notDue: boolean };

export async function checkMyReview(user: User, request: ReviewGradeRequest): Promise<ReviewCheck> {
  const res = await fetch(ME_REVIEWS_API_PATH, {
    method: "POST",
    headers: { ...(await bearerHeader(user)), "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (res.ok) return { ok: true, result: await res.json() };
  return { ok: false, notDue: res.status === HTTP_CONFLICT };
}
