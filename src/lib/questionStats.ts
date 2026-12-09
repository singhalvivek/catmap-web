// questionStats — server-side read of the question_stats crowd layer
//
// One doc per question that has any crowd signal, keyed by question id. Populated two ways that
// feed the same analysis engine: the Career Launcher import writes source:"cl"; a rollup over our
// own stored attempts writes source:"ours" (see scripts/rollup-question-stats.mjs). A question
// with no doc is simply absent from the map — the analysis engine then falls back to the section
// target benchmark and Unknown difficulty, so a cold start degrades rather than breaks.

import { getDb } from "./mongodb";
import type { QuestionStats } from "@/app/cat-prep/models/analysis";

export const QUESTION_STATS_COLLECTION = "question_stats";

type QuestionStatsDoc = QuestionStats & { _id: string };

export async function fetchQuestionStats(
  questionIds: string[]
): Promise<Record<string, QuestionStats>> {
  if (questionIds.length === 0) return {};
  const db = await getDb();
  const docs = await db
    .collection<QuestionStatsDoc>(QUESTION_STATS_COLLECTION)
    .find({ _id: { $in: questionIds } })
    .toArray();

  const map: Record<string, QuestionStats> = {};
  for (const { _id, crowdAccuracy, attemptRate, avgTimeSec, difficulty, n, source } of docs) {
    map[_id] = { crowdAccuracy, attemptRate, avgTimeSec, difficulty, n, source };
  }
  return map;
}
