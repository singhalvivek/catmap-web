// plan-reminders — GET /api/cron/plan-reminders: Vercel Cron's daily run of the plan reminder emails; ?dryRun=1 previews without sending or logging
import { NextRequest, NextResponse } from "next/server";
import { requiredServerEnv } from "@/config/requireEnv";
import { bearerMatches } from "@/lib/bearerSecret";
import { runPlanReminders } from "@/lib/planReminders";

// Sends are paced for Resend's rate limit; the run's cap is sized to fit.
export const maxDuration = 60;

const DRY_RUN_PARAM = "dryRun";
const DRY_RUN_ON = "1";

/** Vercel Cron sends CRON_SECRET as a bearer token; nothing else may start a run. Returns counts, never an address. */
export async function GET(request: NextRequest) {
  try {
    if (!bearerMatches(request.headers.get("authorization"), requiredServerEnv("CRON_SECRET"))) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }
    const dryRun = request.nextUrl.searchParams.get(DRY_RUN_PARAM) === DRY_RUN_ON;
    return NextResponse.json(await runPlanReminders({ now: new Date(), dryRun }));
  } catch (err) {
    console.error("[GET /api/cron/plan-reminders]", err);
    return NextResponse.json({ error: "Plan reminders failed" }, { status: 500 });
  }
}
