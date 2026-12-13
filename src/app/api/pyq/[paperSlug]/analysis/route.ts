// analysis — GET /api/pyq/[paperSlug]/analysis returns the signed-in user's stored/derived attempt analysis
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { fetchOrComputePyqMockAnalysis } from "@/lib/pyqQueries";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paperSlug: string }> }
) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;
  const { paperSlug } = await params;

  try {
    const analysis = await fetchOrComputePyqMockAnalysis(uid, paperSlug);
    return NextResponse.json(analysis);
  } catch (err) {
    console.error("[GET /api/pyq/[paperSlug]/analysis]", err);
    return NextResponse.json({ error: "Failed to fetch analysis" }, { status: 500 });
  }
}
