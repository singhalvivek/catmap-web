// activity — GET /api/profile/activity returns the signed-in user's Mongo-tracked activity for the dashboard
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { fetchProfileActivity } from "@/lib/profileActivity";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  try {
    return NextResponse.json(await fetchProfileActivity(uid));
  } catch (err) {
    console.error("[GET /api/profile/activity]", err);
    return NextResponse.json({ error: "Failed to fetch activity" }, { status: 500 });
  }
}
