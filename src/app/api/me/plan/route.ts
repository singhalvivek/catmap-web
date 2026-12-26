// plan — GET/PUT /api/me/plan: the signed-in user's personal plan (or with ?view=next just its next step) and changes to its settings
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { getMyPlan, savePlanSettings } from "@/lib/planQueries";
import { toNextStep } from "@/lib/planView";
import { PLAN_VIEW_NEXT, PLAN_VIEW_PARAM } from "@/constants/routes";
import { parsePlanSettingsPatch } from "@/lib/planSettingsInput";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  try {
    if (request.nextUrl.searchParams.get(PLAN_VIEW_PARAM) === PLAN_VIEW_NEXT) {
      return NextResponse.json(toNextStep(await getMyPlan(uid, new Date(), { light: true })));
    }
    return NextResponse.json(await getMyPlan(uid));
  } catch (err) {
    console.error("[GET /api/me/plan]", err);
    return NextResponse.json({ error: "Failed to load your plan" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = parsePlanSettingsPatch(body);
  if (!parsed.ok) return NextResponse.json({ errors: parsed.errors }, { status: 400 });

  try {
    if (!(await savePlanSettings(auth.user, parsed.patch))) {
      const errors = parsed.patch.strategy === "custom" ? { pickedTopics: "Pick your chapters first." } : { targetPercentile: "Set your target percentile first." };
      return NextResponse.json({ errors }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PUT /api/me/plan]", err);
    return NextResponse.json({ error: "Failed to save your plan" }, { status: 500 });
  }
}
