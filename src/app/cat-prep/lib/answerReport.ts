// answerReport — sends checked practice answers to the personal plan's answer log: one as it is checked, and a device's earlier answers once after sign-in
import { auth } from "@/lib/firebase";
import { ME_ANSWERS_API_PATH } from "@/constants/routes";
import { NO_ANSWER_SENTINEL } from "@/lib/answerMatch";
import { MAX_REPORTS_PER_CALL, MAX_SETS_PER_CALL } from "@/lib/answerReportInput";
import type { PracticeAnswerReport } from "@/app/cat-prep/models/learner";
import { authedFetch } from "./authedFetch";
import { allLocalProgress, countCheckedAnswers, deviceAnswersBelongTo } from "./practiceProgressStore";

// localStorage: how many checked answers this device had when they were last all in this account's log.
const IMPORTED_PREFIX = "sn_answer_log_imported__";

async function post(answers: PracticeAnswerReport[], imported: boolean): Promise<boolean> {
  const res = await authedFetch(ME_ANSWERS_API_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers, imported }),
  });
  return res.ok;
}

function readImported(uid: string): number {
  try {
    return Number(localStorage.getItem(IMPORTED_PREFIX + uid) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function writeImported(uid: string, count: number): void {
  try {
    localStorage.setItem(IMPORTED_PREFIX + uid, String(count));
  } catch {
    // storage unavailable — the next load uploads again, and the server ignores repeats
  }
}

/**
 * Fire and forget: the answer is already saved on the device and in Firestore. Once it is logged, the device's
 * count of uploaded answers moves with it, so the next page load does not upload everything again.
 */
export function reportCheckedAnswer(report: PracticeAnswerReport): void {
  const uid = auth.currentUser?.uid;
  if (!uid || report.given === "" || report.given === NO_ANSWER_SENTINEL) return;
  post([report], false)
    .then((ok) => {
      const imported = readImported(uid);
      if (ok && imported > 0) writeImported(uid, imported + 1);
    })
    .catch(() => {});
}

/** Calls that each stay within the server's limits on answers and on distinct sets. */
function batches(reports: PracticeAnswerReport[]): PracticeAnswerReport[][] {
  const out: PracticeAnswerReport[][] = [];
  let current: PracticeAnswerReport[] = [];
  let sets = new Set<string>();
  for (const r of reports) {
    const newSet = !sets.has(r.setKey);
    if (current.length >= MAX_REPORTS_PER_CALL || (newSet && sets.size >= MAX_SETS_PER_CALL)) {
      out.push(current);
      current = [];
      sets = new Set();
    }
    current.push(r);
    sets.add(r.setKey);
  }
  if (current.length > 0) out.push(current);
  return out;
}

/**
 * Uploads every checked answer on this device into the account's answer log, so answers given before
 * signing in, or before the log existed, count towards the plan. Only while every stored answer is this
 * account's (see deviceAnswersBelongTo), and only when the device has checked answers it has not uploaded
 * yet. The server keeps each question's first answer, so repeats are harmless.
 */
export async function importDeviceAnswers(uid: string): Promise<void> {
  if (!deviceAnswersBelongTo(uid)) return;
  const checked = countCheckedAnswers();
  if (checked <= readImported(uid)) return;

  const reports: PracticeAnswerReport[] = allLocalProgress().flatMap(({ storageKey, progress }) =>
    Object.keys(progress.correctAnswers).flatMap((q) => {
      const given = progress.answers[Number(q)];
      return given ? [{ setKey: storageKey, qNum: Number(q), given, timeSec: null }] : [];
    })
  );
  for (const batch of batches(reports)) {
    if (!(await post(batch, true))) return;
  }
  writeImported(uid, checked);
}
