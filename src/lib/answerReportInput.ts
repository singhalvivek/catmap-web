// answerReportInput — pure validation of the practice answers a browser sends to the answer log
import type { PracticeAnswerReport } from "@/app/cat-prep/models/learner";

export const MAX_REPORTS_PER_CALL = 300;
/** Each distinct set is one database read, so one call may touch only this many. */
export const MAX_SETS_PER_CALL = 20;
/** Longer than this is not a solve time: the student left the question open. */
export const MAX_TIME_SEC = 3600;
const MAX_GIVEN_LENGTH = 64;
const MAX_SET_KEY_LENGTH = 120;
const MAX_QUESTION_NUMBER = 1000;

/** Keeps only well-formed reports, from at most MAX_SETS_PER_CALL sets; anything else is dropped, never trusted. */
export function sanitizeReports(raw: unknown): PracticeAnswerReport[] {
  if (!Array.isArray(raw)) return [];
  const out: PracticeAnswerReport[] = [];
  const sets = new Set<string>();
  for (const r of raw.slice(0, MAX_REPORTS_PER_CALL)) {
    if (typeof r !== "object" || r === null) continue;
    const { setKey, qNum, given, timeSec } = r as Record<string, unknown>;
    if (typeof setKey !== "string" || setKey.length > MAX_SET_KEY_LENGTH) continue;
    if (typeof qNum !== "number" || !Number.isInteger(qNum) || qNum < 1 || qNum > MAX_QUESTION_NUMBER) continue;
    if (typeof given !== "string" || given.length === 0 || given.length > MAX_GIVEN_LENGTH) continue;
    if (!sets.has(setKey) && sets.size >= MAX_SETS_PER_CALL) continue;
    sets.add(setKey);
    const t = typeof timeSec === "number" && Number.isFinite(timeSec) && timeSec > 0 && timeSec <= MAX_TIME_SEC ? Math.round(timeSec) : null;
    out.push({ setKey, qNum, given, timeSec: t });
  }
  return out;
}
