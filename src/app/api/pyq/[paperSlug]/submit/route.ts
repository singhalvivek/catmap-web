// submit — POST /api/pyq/[paperSlug]/submit grades the signed-in user's mock-test answers server-side and saves the attempt
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { gradeAndSavePyqMockAttempt, DuplicatePyqAttemptError } from "@/lib/pyqQueries";

type RequestBody = {
  responses: Record<string, number | null>;
  timings: Record<string, number>;
  totalTimeSeconds: number;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ paperSlug: string }> }
) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;
  const { paperSlug } = await params;

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { responses, timings, totalTimeSeconds } = body;
  if (typeof responses !== "object" || typeof totalTimeSeconds !== "number") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    const result = await gradeAndSavePyqMockAttempt({ paperSlug, uid, responses, timings, totalTimeSeconds });
    return NextResponse.json({
      ...result,
      completedAt: result.completedAt.toISOString(),
    });
  } catch (err) {
    if (err instanceof DuplicatePyqAttemptError) {
      return NextResponse.json({ error: "Already submitted" }, { status: 409 });
    }
    console.error("[POST /api/pyq/[paperSlug]/submit]", err);
    return NextResponse.json({ error: "Failed to submit attempt" }, { status: 500 });
  }
}
