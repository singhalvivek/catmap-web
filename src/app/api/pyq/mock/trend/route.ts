// trend — GET /api/pyq/mock/trend?uid= returns the user's mock history as a trend
import { NextRequest, NextResponse } from "next/server";
import { fetchUserMockTrend } from "@/lib/pyqQueries";

export async function GET(request: NextRequest) {
  const uid = request.nextUrl.searchParams.get("uid");
  if (!uid) {
    return NextResponse.json({ error: "Missing required param: uid" }, { status: 400 });
  }

  try {
    return NextResponse.json(await fetchUserMockTrend(uid));
  } catch (err) {
    console.error("[GET /api/pyq/mock/trend]", err);
    return NextResponse.json({ error: "Failed to fetch trend" }, { status: 500 });
  }
}
