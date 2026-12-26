// cohort-stats — GET /api/cron/cohort-stats: Vercel Cron's daily refresh of what the whole cohort's log teaches the plan (difficulty calibration, hours per topic)
import { NextRequest, NextResponse } from "next/server";
import { requiredServerEnv } from "@/config/requireEnv";
import { bearerMatches } from "@/lib/bearerSecret";
import { refreshCohortStats } from "@/lib/cohortStats";

// It replays every student's log once; give it the function's full minute.
export const maxDuration = 60;

/** Vercel Cron sends CRON_SECRET as a bearer token; nothing else may start a run. Returns the cohort numbers, nothing personal. */
export async function GET(request: NextRequest) {
  try {
    if (!bearerMatches(request.headers.get("authorization"), requiredServerEnv("CRON_SECRET"))) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }
    const stats = await refreshCohortStats();
    return NextResponse.json({ computedAt: stats.computedAt, students: stats.students, topics: Object.keys(stats.topics).length, bandOffsets: stats.bandOffsets, refitReady: stats.refitReady });
  } catch (err) {
    console.error("[GET /api/cron/cohort-stats]", err);
    return NextResponse.json({ error: "Cohort stats failed" }, { status: 500 });
  }
}
