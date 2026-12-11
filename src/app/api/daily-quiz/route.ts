// daily-quiz — GET /api/daily-quiz[?date=YYYY-MM-DD]; returns DailyTest (testId is its date) or 404; no date means today
import { NextRequest, NextResponse } from "next/server";
import { fetchDailyTest, fetchOrPickDailyTest } from "@/lib/dailyQuizQueries";
import { getTodayIST } from "@/lib/dateIST";

export async function GET(request: NextRequest) {
  // Without a date the server's own IST today is used, so a device clock that is off near midnight asks for the
  // right day.
  const today = getTodayIST();
  const date = request.nextUrl.searchParams.get("date") ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid or missing date" }, { status: 400 });
  }

  try {
    // Only today may pick and save a quiz; any other date is read as it is.
    const test = date === today ? await fetchOrPickDailyTest(date) : await fetchDailyTest(date);
    if (!test) {
      return NextResponse.json({ error: "No quiz scheduled for this date" }, { status: 404 });
    }
    return NextResponse.json(test);
  } catch (err) {
    console.error("[GET /api/daily-quiz]", err);
    return NextResponse.json({ error: "Failed to fetch quiz" }, { status: 500 });
  }
}
