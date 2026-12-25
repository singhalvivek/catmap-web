// submit — POST /api/pyq/[paperSlug]/submit[?section=] grades the signed-in user's mock-test answers server-side and saves the attempt: the whole paper, or one section of it
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { gradeAndSavePyqMockAttempt, gradeAndSavePyqSectionAttempt, DuplicatePyqAttemptError } from "@/lib/pyqQueries";
import { SECTION_PARAM, parseSectionParam } from "@/lib/mockScope";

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

  const section = parseSectionParam(request.nextUrl.searchParams.get(SECTION_PARAM));
  try {
    const attempt = { paperSlug, uid, responses, timings, totalTimeSeconds };
    const result = section ? await gradeAndSavePyqSectionAttempt({ ...attempt, section }) : await gradeAndSavePyqMockAttempt(attempt);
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
