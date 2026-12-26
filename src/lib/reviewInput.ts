// reviewInput — pure validation of one spaced re-try a browser sends to be graded
import type { ReviewGradeRequest } from "@/app/cat-prep/models/review";
import { NO_ANSWER_SENTINEL } from "./answerMatch";
import { MAX_TIME_SEC } from "./answerReportInput";

/** A practice qid is an ObjectId, or `<setDocId>#<n>` inside an RC passage or DILR set. */
const MAX_QID_LENGTH = 40;
const MAX_GIVEN_LENGTH = 64;

/** The request when it is well formed, else null; nothing about correctness is taken from it. */
export function parseReviewGradeRequest(raw: unknown): ReviewGradeRequest | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { qid, given, timeSec } = raw as Record<string, unknown>;
  if (typeof qid !== "string" || qid.length === 0 || qid.length > MAX_QID_LENGTH) return null;
  if (typeof given !== "string") return null;
  const answer = given.trim();
  if (answer.length === 0 || answer.length > MAX_GIVEN_LENGTH || answer === NO_ANSWER_SENTINEL) return null;
  const t = typeof timeSec === "number" && Number.isFinite(timeSec) && timeSec > 0 && timeSec <= MAX_TIME_SEC ? Math.round(timeSec) : null;
  return { qid, given: answer, timeSec: t };
}
