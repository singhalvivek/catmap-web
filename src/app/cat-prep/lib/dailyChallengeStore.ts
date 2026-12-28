// dailyChallengeStore — Daily Challenge-specific wrapper around the shared sectionedTestStore
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";
import { DAILY_CHALLENGE_RESULT_API_PATH } from "@/constants/routes";
import * as store from "./sectionedTestStore";
import { SECTIONED_TEST_PREFIX } from "@/constants/sectionedTest";
import { USER_CACHE } from "@/constants/userCache";
import { getTodayIST } from "@/lib/dateIST";
import { forgetUserCache, readUserCache, writeUserCache } from "./userDataCache";
import { isKeptStreak, streakAfterDone } from "./dailyDoseStreak";

const PREFIX = SECTIONED_TEST_PREFIX.dailyChallenge;

export function saveResultLocally(uid: string, date: string, result: DailyChallengeResult): void {
  if (!store.saveResultLocally(PREFIX, uid, date, result)) return;
  // Today's set just counted: the kept streak moves on by the server's rule, so Daily Dose
  // shows the new count at once, or is dropped when the copy cannot say. The profile's kept
  // figures are out of date either way.
  const today = getTodayIST();
  const moved = date === today ? streakAfterDone(readUserCache(USER_CACHE.streak, uid, isKeptStreak), today) : null;
  if (moved) writeUserCache(USER_CACHE.streak, uid, moved);
  else forgetUserCache(USER_CACHE.streak, uid);
  forgetUserCache(USER_CACHE.profile, uid);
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
