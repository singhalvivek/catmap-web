// inactive-segment — POST /api/admin/email/inactive-segment: refreshes the Resend "Inactive N+ days" segment; for Charlie's Resend connector
import { NextRequest, NextResponse } from "next/server";
import { requiredServerEnv } from "@/config/requireEnv";
import { getDb } from "@/lib/mongodb";
import { bearerMatches } from "@/lib/bearerSecret";
import { syncInactiveSegment } from "../../../../../../scripts/lib/inactiveSync.mjs";

// A handful of paced Resend calls per changed member; enough for a list in the hundreds.
export const maxDuration = 60;

const MIN_DAYS = 1;
const MAX_DAYS = 365;

/**
 * Machine-to-machine only: the caller holds ADMIN_SYNC_SECRET (Charlie's connector keeps it in
 * its own secrets). It never returns an email address, only counts and the segment to send to.
 */
export async function POST(request: NextRequest) {
  try {
    if (!bearerMatches(request.headers.get("authorization"), requiredServerEnv("ADMIN_SYNC_SECRET"))) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }
    const body = (await request.json().catch(() => null)) as { days?: unknown } | null;
    const days = Number(body?.days);
    if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
      return NextResponse.json({ error: `days must be a whole number from ${MIN_DAYS} to ${MAX_DAYS}` }, { status: 400 });
    }

    const result = await syncInactiveSegment({
      db: await getDb(),
      apiKey: requiredServerEnv("RESEND_API_KEY"),
      days,
      write: true,
    });
    return NextResponse.json({
      segmentId: result.segmentId,
      segmentName: result.segmentName,
      members: result.members,
      added: result.add.length,
      removed: result.remove.length,
    });
  } catch (err) {
    console.error("[POST /api/admin/email/inactive-segment]", err);
    return NextResponse.json({ error: "Failed to refresh the segment" }, { status: 500 });
  }
}
