// activity — GET /api/profile/activity?uid= returns the user's Mongo-tracked activity for the dashboard
import { NextRequest, NextResponse } from "next/server";
import { fetchProfileActivity } from "@/lib/profileActivity";

export async function GET(request: NextRequest) {
  const uid = request.nextUrl.searchParams.get("uid");
  if (!uid) {
    return NextResponse.json({ error: "Missing required param: uid" }, { status: 400 });
  }

  try {
    return NextResponse.json(await fetchProfileActivity(uid));
  } catch (err) {
    console.error("[GET /api/profile/activity]", err);
    return NextResponse.json({ error: "Failed to fetch activity" }, { status: 500 });
  }
}
