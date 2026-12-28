// sectionedTestStore — generic localStorage helpers for any timed sectioned-test feature (drafts + results), with an API fallback for cross-device result lookup
import type {
  DailyChallengeDraft,
  DailyChallengeResult,
  SerializedDailyChallengeResult,
} from "../models/dailyChallenge";
import { auth } from "@/lib/firebase";
import { authedFetch } from "./authedFetch";

// Keys are scoped by uid: localStorage is per-browser, not per-account, so an
// unscoped key hands the previous signed-in user's draft or result to the next
// one on a shared device.
const draftKey = (keyPrefix: string, uid: string, id: string) => `${keyPrefix}_${uid}_draft_${id}`;
const resultKey = (keyPrefix: string, uid: string, id: string) => `${keyPrefix}_${uid}_result_${id}`;

// Keys written before uid scoping (`dc_draft_<date>`) are unreadable now and
// would otherwise sit in localStorage forever holding another user's answers.
// They are dropped rather than migrated: adopting one would hand the previous
// user's data to whoever is signed in, which is the bug being fixed.
const purgedPrefixes = new Set<string>();
function purgeLegacyKeys(keyPrefix: string): void {
  if (purgedPrefixes.has(keyPrefix)) return;
  purgedPrefixes.add(keyPrefix);
  try {
    const legacy = new RegExp(`^${keyPrefix}_(draft|result)_`);
    Object.keys(localStorage)
      .filter((k) => legacy.test(k))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // localStorage unavailable — nothing to purge
  }
}

// ---- Result helpers ----

/** True when the result is kept for `uid`: false for another account, or when storage refuses. */
export function saveResultLocally(
  keyPrefix: string,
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

export function getLocalResult(keyPrefix: string, uid: string, id: string): DailyChallengeResult | null {
  purgeLegacyKeys(keyPrefix);
  return readLocalResult(keyPrefix, uid, id);
}

function readLocalResult(keyPrefix: string, uid: string, id: string): DailyChallengeResult | null {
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
  keyPrefix: string,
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

export function getDraft(keyPrefix: string, uid: string, id: string): DailyChallengeDraft | null {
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
  keyPrefix: string,
  uid: string,
  id: string,
  draft: DailyChallengeDraft
): void {
  try {
    localStorage.setItem(draftKey(keyPrefix, uid, id), JSON.stringify(draft));
  } catch {
    // silently skip
  }
}

export function clearDraft(keyPrefix: string, uid: string, id: string): void {
  try {
    localStorage.removeItem(draftKey(keyPrefix, uid, id));
  } catch {
    // silently skip
  }
}
