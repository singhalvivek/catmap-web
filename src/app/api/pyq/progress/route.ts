// progress — GET /api/pyq/progress returns the signed-in user's per-paper mock-answered-question counts
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { getPyqMockAnsweredCounts } from "@/lib/pyqQueries";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  try {
    const counts = await getPyqMockAnsweredCounts(uid);
    return NextResponse.json(counts);
  } catch (err) {
    console.error("[GET /api/pyq/progress]", err);
    return NextResponse.json({ error: "Failed to fetch progress" }, { status: 500 });
  }
}
