// learning — POST /api/me/learning: the signed-in student learned a plan topic, said they know it, or revised it
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { saveTopicLearning } from "@/lib/learningQueries";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { LEARNING_MODES, type LearningMode } from "@/app/cat-prep/models/learner";

const isMode = (value: unknown): value is LearningMode => LEARNING_MODES.some((m) => m === value);

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { topicKey, mode } = (typeof body === "object" && body !== null ? body : {}) as { topicKey?: unknown; mode?: unknown };
  if (typeof topicKey !== "string" || !getLearnerTopic(topicKey) || !isMode(mode)) {
    return NextResponse.json({ error: "Expected a plan topic and learned, known or revised" }, { status: 400 });
  }

  try {
    await saveTopicLearning(auth.user.uid, topicKey, mode);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/me/learning]", err);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
}
