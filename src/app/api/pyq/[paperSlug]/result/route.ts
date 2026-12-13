// result — GET /api/pyq/[paperSlug]/result returns the signed-in user's stored mock-test attempt or null
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { getStoredPyqMockResult } from "@/lib/pyqQueries";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paperSlug: string }> }
) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;
  const { paperSlug } = await params;

  try {
    const result = await getStoredPyqMockResult(uid, paperSlug);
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
