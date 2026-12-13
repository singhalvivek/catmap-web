// daily-dose/streak — GET /api/daily-dose/streak; the signed-in user's current streak + today's completion flags
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { getDailyDoseStreak } from "@/lib/dailyDoseQueries";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  try {
    const data = await getDailyDoseStreak(uid);
    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/daily-dose/streak]", err);
    return NextResponse.json({ error: "Failed to fetch streak" }, { status: 500 });
  }
}
