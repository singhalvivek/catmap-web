// reviews — GET/POST /api/me/reviews: the signed-in user's spaced re-tries due today, and grading one of them server-side
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { fetchDueReviews, gradeReview, REVIEW_REJECTION, type ReviewRejection } from "@/lib/reviewQueries";
import { parseReviewGradeRequest } from "@/lib/reviewInput";

const REJECTION_RESPONSE: Record<ReviewRejection, { error: string; status: number }> = {
  [REVIEW_REJECTION.notDue]: { error: "This question is not due for a re-try today", status: 409 },
  [REVIEW_REJECTION.unavailable]: { error: "This question can no longer be graded", status: 404 },
};

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;

  try {
    return NextResponse.json(await fetchDueReviews(auth.user.uid));
  } catch (err) {
    console.error("[GET /api/me/reviews]", err);
    return NextResponse.json({ error: "Failed to load your reviews" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = parseReviewGradeRequest(body);
  if (!parsed) return NextResponse.json({ error: "Send a qid and an answer" }, { status: 400 });

  try {
    const outcome = await gradeReview(auth.user.uid, parsed);
    if (outcome.ok) return NextResponse.json(outcome.result);
    const { error, status } = REJECTION_RESPONSE[outcome.reason];
    return NextResponse.json({ error }, { status });
  } catch (err) {
    console.error("[POST /api/me/reviews]", err);
    return NextResponse.json({ error: "Failed to grade your answer" }, { status: 500 });
  }
}
