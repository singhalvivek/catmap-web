// trend — GET /api/pyq/mock/trend returns the signed-in user's mock history as a trend
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { fetchUserMockTrend } from "@/lib/pyqQueries";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  try {
    return NextResponse.json(await fetchUserMockTrend(uid));
  } catch (err) {
    console.error("[GET /api/pyq/mock/trend]", err);
    return NextResponse.json({ error: "Failed to fetch trend" }, { status: 500 });
  }
}
