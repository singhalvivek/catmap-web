// pyqMockStore — PYQ mock-test wrapper around the shared sectionedTestStore
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";
import { pyqPaperApiPath } from "@/constants/routes";
import * as store from "./sectionedTestStore";
import { SECTIONED_TEST_PREFIX } from "@/constants/sectionedTest";
import { USER_CACHE } from "@/constants/userCache";
import { forgetUserCache } from "./userDataCache";

const PREFIX = SECTIONED_TEST_PREFIX.pyqMock;

export function saveResultLocally(
  uid: string,
  paperSlug: string,
  result: DailyChallengeResult
): void {
  if (!store.saveResultLocally(PREFIX, uid, paperSlug, result)) return;
  // A new mock changes the solved counts, every paper's trend and the profile, so their kept
  // copies go.
  forgetUserCache(USER_CACHE.pyqMockCounts, uid);
  forgetUserCache(USER_CACHE.pyqAnalysis, uid);
  forgetUserCache(USER_CACHE.profile, uid);
}

/**
 * Returns the stored result for a paper's mock attempt.
 * Checks localStorage first; falls back to the API for cross-device scenarios.
 */
export async function getPyqMockResult(
  uid: string,
  paperSlug: string
): Promise<DailyChallengeResult | null> {
  return store.getStoredResult(
    PREFIX,
    uid,
    paperSlug,
    pyqPaperApiPath(paperSlug, "result")
  );
}

/** A paper's mock result for useStoredResult: this device's copy at once, the account's once signed in. */
export const pyqMockResults: store.ResultStore = {
  readLocal: (uid, paperSlug) => store.getLocalResult(PREFIX, uid, paperSlug),
  fetch: getPyqMockResult,
};

export function getPyqMockDraft(uid: string, paperSlug: string): DailyChallengeDraft | null {
  return store.getDraft(PREFIX, uid, paperSlug);
}

export function savePyqMockDraft(
  uid: string,
  paperSlug: string,
  draft: DailyChallengeDraft
): void {
  store.saveDraft(PREFIX, uid, paperSlug, draft);
}

export function clearPyqMockDraft(uid: string, paperSlug: string): void {
  store.clearDraft(PREFIX, uid, paperSlug);
}
