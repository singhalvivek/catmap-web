// sectionedTestStore — generic localStorage helpers for any timed sectioned-test feature (drafts + results), with an API fallback for cross-device result lookup and a sign-out wipe of them all
import type {
  DailyChallengeDraft,
  DailyChallengeResult,
  SerializedDailyChallengeResult,
} from "../models/dailyChallenge";
import { auth } from "@/lib/firebase";
import { SECTIONED_TEST_PREFIX, type SectionedTestPrefix } from "@/constants/sectionedTest";
import { authedFetch } from "./authedFetch";
import { removeLocalStorageKeys } from "./localStorageKeys";

// Keys are scoped by uid: localStorage is per-browser, not per-account, so an
// unscoped key hands the previous signed-in user's draft or result to the next
// one on a shared device.
const draftKey = (keyPrefix: SectionedTestPrefix, uid: string, id: string) => `${keyPrefix}_${uid}_draft_${id}`;
const resultKey = (keyPrefix: SectionedTestPrefix, uid: string, id: string) => `${keyPrefix}_${uid}_result_${id}`;

// Keys written before uid scoping (`dc_draft_<date>`) are unreadable now and
// would otherwise sit in localStorage forever holding another user's answers.
// They are dropped rather than migrated: adopting one would hand the previous
// user's data to whoever is signed in, which is the bug being fixed.
const purgedPrefixes = new Set<SectionedTestPrefix>();
function purgeLegacyKeys(keyPrefix: SectionedTestPrefix): void {
  if (purgedPrefixes.has(keyPrefix)) return;
  purgedPrefixes.add(keyPrefix);
  const legacy = new RegExp(`^${keyPrefix}_(draft|result)_`);
  removeLocalStorageKeys((k) => legacy.test(k));
}

// Both key shapes: `<prefix>_<uid>_<kind>_<id>` and the legacy `<prefix>_<kind>_<id>`.
const SAVED_TEST_KEY = new RegExp(
  `^(${Object.values(SECTIONED_TEST_PREFIX).join("|")})_(.+_)?(draft|result)_`
);

/**
 * Drops every saved result and draft on this browser, for every account and every test, on an
 * explicit sign-out: the device may be handed to someone else. Results come back from the server;
 * an unfinished draft is lost, which is the accepted cost (P015).
 */
export function clearSavedTests(): void {
  removeLocalStorageKeys((k) => SAVED_TEST_KEY.test(k));
}

// ---- Result helpers ----

/** True when the result is kept for `uid`: false for another account, or when storage refuses. */
export function saveResultLocally(
  keyPrefix: SectionedTestPrefix,
  uid: string,
  id: string,
  result: DailyChallengeResult
): boolean {
  // The test can open for the remembered user before Firebase answers (P013); a result is
  // kept only under the account Firebase says submitted it.
  if (auth.currentUser?.uid !== uid) return false;
  try {
    localStorage.setItem(
      resultKey(keyPrefix, uid, id),
      JSON.stringify({ ...result, completedAt: result.completedAt.toISOString() })
    );
    return true;
  } catch {
    // localStorage unavailable (e.g. private browsing quota exceeded) — silently skip
    return false;
  }
}

/**
 * One feature's saved results, bound to its key prefix, for code that reads them without knowing
 * the prefix (useStoredResult).
 */
export type ResultStore = {
  /** This device's copy, read synchronously. */
  readLocal: (uid: string, id: string) => DailyChallengeResult | null;
  /** This device's copy, else the account's from the API; needs Firebase's signed-in user. */
  fetch: (uid: string, id: string) => Promise<DailyChallengeResult | null>;
};

export function getLocalResult(keyPrefix: SectionedTestPrefix, uid: string, id: string): DailyChallengeResult | null {
  purgeLegacyKeys(keyPrefix);
  return readLocalResult(keyPrefix, uid, id);
}

function readLocalResult(keyPrefix: SectionedTestPrefix, uid: string, id: string): DailyChallengeResult | null {
  try {
    const raw = localStorage.getItem(resultKey(keyPrefix, uid, id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedDailyChallengeResult;
    return { ...parsed, completedAt: new Date(parsed.completedAt) };
  } catch {
    return null;
  }
}

/**
 * Returns the stored result for a given test id. Checks localStorage first;
 * falls back to `fetchUrl` (a fully-built API URL, called with the signed-in user's token) for cross-device scenarios.
 */
export async function getStoredResult(
  keyPrefix: SectionedTestPrefix,
  uid: string,
  id: string,
  fetchUrl: string
): Promise<DailyChallengeResult | null> {
  purgeLegacyKeys(keyPrefix);
  const local = readLocalResult(keyPrefix, uid, id);
  if (local) return local;

  try {
    const res = await authedFetch(fetchUrl);
    if (!res.ok) return null;
    const data = (await res.json()) as SerializedDailyChallengeResult | null;
    if (!data) return null;
    const result: DailyChallengeResult = {
      ...data,
      completedAt: new Date(data.completedAt),
    };
    // Cache in localStorage for future page loads on this device
    saveResultLocally(keyPrefix, uid, id, result);
    return result;
  } catch {
    return null;
  }
}

// ---- Draft helpers ----

export function getDraft(keyPrefix: SectionedTestPrefix, uid: string, id: string): DailyChallengeDraft | null {
  purgeLegacyKeys(keyPrefix);
  try {
    const raw = localStorage.getItem(draftKey(keyPrefix, uid, id));
    if (!raw) return null;
    return JSON.parse(raw) as DailyChallengeDraft;
  } catch {
    return null;
  }
}

export function saveDraft(
  keyPrefix: SectionedTestPrefix,
  uid: string,
  id: string,
  draft: DailyChallengeDraft
): void {
  // Defence in depth in this tab: a debounced save landing after sign-out writes nothing. Another
  // tab's late write is cleared when Firebase tells that tab (authSession, SIGNED_OUT_KEY).
  if (auth.currentUser?.uid !== uid) return;
  try {
    localStorage.setItem(draftKey(keyPrefix, uid, id), JSON.stringify(draft));
  } catch {
    // silently skip
  }
}

export function clearDraft(keyPrefix: SectionedTestPrefix, uid: string, id: string): void {
  try {
    localStorage.removeItem(draftKey(keyPrefix, uid, id));
  } catch {
    // silently skip
  }
}
