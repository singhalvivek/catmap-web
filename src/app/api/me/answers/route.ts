// answers — POST /api/me/answers: grades the signed-in user's checked practice answers server-side and adds them to answer_log
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { recordPracticeAnswers } from "@/lib/answerLog";
import { sanitizeReports } from "@/lib/answerReportInput";

type RequestBody = { answers?: unknown; imported?: unknown };

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { uid } = auth.user;

  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const reports = sanitizeReports(body.answers);
  if (reports.length === 0) return NextResponse.json({ error: "No valid answers" }, { status: 400 });

  try {
    const recorded = await recordPracticeAnswers(uid, reports, { imported: body.imported === true });
    return NextResponse.json({ recorded });
  } catch (err) {
    console.error("[POST /api/me/answers]", err);
    return NextResponse.json({ error: "Failed to record answers" }, { status: 500 });
  }
}
