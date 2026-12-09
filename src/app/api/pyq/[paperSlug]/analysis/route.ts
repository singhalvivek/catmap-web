// analysis — GET /api/pyq/[paperSlug]/analysis?uid= returns the stored/derived attempt analysis
import { NextRequest, NextResponse } from "next/server";
import { fetchOrComputePyqMockAnalysis } from "@/lib/pyqQueries";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paperSlug: string }> }
) {
  const { paperSlug } = await params;
  const uid = request.nextUrl.searchParams.get("uid");

  if (!uid) {
    return NextResponse.json({ error: "Missing required param: uid" }, { status: 400 });
  }

  try {
    const analysis = await fetchOrComputePyqMockAnalysis(uid, paperSlug);
    return NextResponse.json(analysis);
  } catch (err) {
    console.error("[GET /api/pyq/[paperSlug]/analysis]", err);
    return NextResponse.json({ error: "Failed to fetch analysis" }, { status: 500 });
  }
}
