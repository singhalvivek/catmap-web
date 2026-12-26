// pyqMockStore — PYQ mock-test wrapper around the shared sectionedTestStore (key prefix "pyq_mock"); a whole paper or one section of it
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";
import { mockApiPath, scopeKey, type MockScope } from "@/lib/mockScope";
import * as store from "./sectionedTestStore";

const PREFIX = "pyq_mock";

export function saveResultLocally(uid: string, scope: MockScope, result: DailyChallengeResult): void {
  store.saveResultLocally(PREFIX, uid, scopeKey(scope), result);
}

/**
 * Returns the stored result for a mock attempt.
 * Checks localStorage first; falls back to the API for cross-device scenarios.
 */
export async function getPyqMockResult(uid: string, scope: MockScope): Promise<DailyChallengeResult | null> {
  return store.getStoredResult(PREFIX, uid, scopeKey(scope), mockApiPath(scope, "result"));
}

export function getPyqMockDraft(uid: string, scope: MockScope): DailyChallengeDraft | null {
  return store.getDraft(PREFIX, uid, scopeKey(scope));
}

export function savePyqMockDraft(uid: string, scope: MockScope, draft: DailyChallengeDraft): void {
  store.saveDraft(PREFIX, uid, scopeKey(scope), draft);
}

export function clearPyqMockDraft(uid: string, scope: MockScope): void {
  store.clearDraft(PREFIX, uid, scopeKey(scope));
}
