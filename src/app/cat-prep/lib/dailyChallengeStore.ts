// dailyChallengeStore — Daily Challenge-specific wrapper around the shared sectionedTestStore (key prefix "dc")
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";
import { DAILY_CHALLENGE_RESULT_API_PATH } from "@/constants/routes";
import * as store from "./sectionedTestStore";
import { USER_CACHE } from "@/constants/userCache";
import { forgetUserCache } from "./userDataCache";

const PREFIX = "dc";

export function saveResultLocally(uid: string, date: string, result: DailyChallengeResult): void {
  store.saveResultLocally(PREFIX, uid, date, result);
  // Today's set just counted, so the kept streak is out of date.
  forgetUserCache(USER_CACHE.streak, uid);
}

/**
 * Returns the stored result for today's quiz.
 * Checks localStorage first; falls back to the API for cross-device scenarios.
 */
export async function getDailyChallengeResult(
  uid: string,
  date: string
): Promise<DailyChallengeResult | null> {
  return store.getStoredResult(
    PREFIX,
    uid,
    date,
    `${DAILY_CHALLENGE_RESULT_API_PATH}?date=${encodeURIComponent(date)}`
  );
}

/** Today's result for useStoredResult: this device's copy at once, the account's once signed in. */
export const dailyChallengeResults: store.ResultStore = {
  readLocal: (uid, date) => store.getLocalResult(PREFIX, uid, date),
  fetch: getDailyChallengeResult,
};

export function getDailyChallengeDraft(uid: string, date: string): DailyChallengeDraft | null {
  return store.getDraft(PREFIX, uid, date);
}

export function saveDailyChallengeDraft(
  uid: string,
  date: string,
  draft: DailyChallengeDraft
): void {
  store.saveDraft(PREFIX, uid, date, draft);
}

export function clearDailyChallengeDraft(uid: string, date: string): void {
  store.clearDraft(PREFIX, uid, date);
}
