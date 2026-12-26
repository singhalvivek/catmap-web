// result — GET /api/pyq/[paperSlug]/result[?section=] returns the signed-in user's stored mock-test attempt (whole paper or one section) or null
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { getStoredPyqMockResult, getStoredPyqSectionResult } from "@/lib/pyqQueries";
import { SECTION_PARAM, parseSectionParam } from "@/lib/mockScope";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paperSlug: string }> }
) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;
  const { paperSlug } = await params;

  try {
    const section = parseSectionParam(request.nextUrl.searchParams.get(SECTION_PARAM));
    const result = section ? await getStoredPyqSectionResult(uid, paperSlug, section) : await getStoredPyqMockResult(uid, paperSlug);
    if (!result) {
      return NextResponse.json(null);
    }
    return NextResponse.json({
      ...result,
      completedAt: result.completedAt.toISOString(),
    });
  } catch (err) {
    console.error("[GET /api/pyq/[paperSlug]/result]", err);
    return NextResponse.json({ error: "Failed to fetch result" }, { status: 500 });
  }
}
