// practiceProgressStore — localStorage + Firestore helpers for practice attempt persistence
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, type DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { USER_CACHE } from "@/constants/userCache";
import { forgetUserCache } from "./userDataCache";

export type PracticeProgress = {
  answers: Record<number, string>;        // qNum → selected option (A/B/C/D)
  correctAnswers: Record<number, string>; // qNum → correct letter (set after Check, not the full explanation)
};

export const PROGRESS_PREFIX = "sn_practice__";

export const EMPTY_PROGRESS: PracticeProgress = { answers: {}, correctAnswers: {} };

// Newer answers win over older ones; nothing here ever deletes an answer.
export function mergeProgress(base: PracticeProgress, incoming: PracticeProgress): PracticeProgress {
  return {
    answers: { ...base.answers, ...incoming.answers },
    correctAnswers: { ...base.correctAnswers, ...incoming.correctAnswers },
  };
}

// Recorded as the correct answer when a question's key is missing from the source data: it
// locks the question as checked without matching any real option, number or sequence.
export const NO_ANSWER_SENTINEL = "—";

function roundTo2dp(n: number): number {
  return Math.round(n * 100) / 100;
}

// An option letter or jumble sequence must match exactly; a typed (TITA) number matches when
// it rounds to the key at 2 decimals, so "12" is right for a key of "12.0".
export function answersMatch(given: string, key: string): boolean {
  if (given === key) return true;
  const g = parseFloat(given);
  const k = parseFloat(key);
  return !Number.isNaN(g) && !Number.isNaN(k) && roundTo2dp(g) === roundTo2dp(k);
}

/*
 * Anything summarising attempts has to know when one is written. Without this the rollup
 * was computed once per mount and never again, so answering a chapter and navigating back
 * to the index showed the figures from before you started.
 */
const listeners = new Set<() => void>();

/*
 * Bumped on every write. Readers cache a rollup, and the cache used to be cleared only by a
 * live listener — but no summariser is mounted on a player route, so answering questions
 * notified an empty set and the index came back showing the figures from before. A version
 * the reader can compare against does not depend on anyone being subscribed at the time.
 */
let version = 0;

export function practiceProgressVersion(): number {
  return version;
}

export function subscribePracticeProgress(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function notifyPracticeProgress(): void {
  version += 1;
  for (const listener of listeners) listener();
}

// ---- localStorage ----

export function loadLocalProgress(storageKey: string): PracticeProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_PREFIX + storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      answers: (parsed.answers as Record<number, string>) ?? {},
      correctAnswers: (parsed.correctAnswers as Record<number, string>) ?? {},
    };
  } catch {
    return null;
  }
}

function writeLocalProgress(storageKey: string, data: PracticeProgress): void {
  try {
    localStorage.setItem(PROGRESS_PREFIX + storageKey, JSON.stringify(data));
  } catch {
    // storage quota exceeded — ignore
  }
}

export function saveLocalProgress(storageKey: string, data: PracticeProgress): void {
  writeLocalProgress(storageKey, data);
  notifyPracticeProgress();
}

// ---- Firestore ----

const PRACTICE_COLLECTION = "practiceProgress";

/** The account's saved practice answers, one document per set. */
export function practiceProgressCollection(uid: string) {
  return collection(db, "users", uid, PRACTICE_COLLECTION);
}

function practiceDocRef(uid: string, storageKey: string) {
  return doc(db, "users", uid, PRACTICE_COLLECTION, storageKey);
}

function progressFromDoc(data: DocumentData): PracticeProgress {
  return {
    answers: (data.answers as Record<number, string>) ?? {},
    correctAnswers: (data.correctAnswers as Record<number, string>) ?? {},
  };
}

export async function loadFirestoreProgress(
  uid: string,
  storageKey: string
): Promise<PracticeProgress | null> {
  try {
    const snapshot = await getDoc(practiceDocRef(uid, storageKey));
    return snapshot.exists() ? progressFromDoc(snapshot.data()) : null;
  } catch {
    return null;
  }
}

function hasNewAnswers(remote: PracticeProgress, local: PracticeProgress): boolean {
  const missing = (from: Record<number, string>, into: Record<number, string>) =>
    Object.keys(from).some((q) => !(q in into));
  return missing(remote.answers, local.answers) || missing(remote.correctAnswers, local.correctAnswers);
}

// Every chapter this device holds answers for, by its storage key.
function localProgressKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(PROGRESS_PREFIX)) keys.push(key.slice(PROGRESS_PREFIX.length));
    }
  } catch {
    // storage unavailable — nothing to upload
  }
  return keys;
}

/** How many questions on this device have been checked, across every practice surface. */
export function countCheckedAnswers(): number {
  return localProgressKeys().reduce(
    (total, key) => total + Object.keys(loadLocalProgress(key)?.correctAnswers ?? {}).length,
    0
  );
}

// localStorage: the account this device's practice answers belong to — the first one to sign
// in here. Answers are bulk-uploaded only into that account, so a second person signing in on
// a shared phone never gets the first person's answers copied into theirs.
const OWNER_KEY = "sn_practice_owner";

function readOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function claimOwner(uid: string): void {
  try {
    localStorage.setItem(OWNER_KEY, uid);
  } catch {
    // storage unavailable — nothing was uploaded either
  }
}

// The questions `from` has and `into` lacks, so an upload never replaces an answer the account holds.
function missingFrom(from: PracticeProgress, into: PracticeProgress): PracticeProgress {
  const missing = (a: Record<number, string>, b: Record<number, string>) =>
    Object.fromEntries(Object.entries(a).filter(([q]) => !(q in b)));
  return { answers: missing(from.answers, into.answers), correctAnswers: missing(from.correctAnswers, into.correctAnswers) };
}

const isEmptyProgress = (p: PracticeProgress) =>
  Object.keys(p.answers).length === 0 && Object.keys(p.correctAnswers).length === 0;

/*
 * Syncs this account's practice answers with this device, both ways, after sign-in.
 *
 * Down: the Continue strip, the practice index and the PYQ summary read only localStorage,
 * so on a device that has never opened a chapter (or whose site data was cleared) they
 * stayed empty after sign-in while Firestore held everything. Local answers win where both
 * exist, so this can never replace work done on this device with an older snapshot, and
 * nothing is deleted.
 *
 * Up: answers given while signed out were only written to the account the next time a
 * question in the same chapter was answered, so a chapter finished before signing in never
 * reached it. Now the questions the account lacks are written, chapter by chapter, and
 * only into the account that owns this device's answers (see OWNER_KEY).
 *
 * Resolves to how many chapters gained answers locally, or null when Firestore could not be
 * read. Subscribers are told once however many chapters changed, and not at all if none did.
 */
export async function hydrateLocalFromFirestore(uid: string): Promise<number | null> {
  const remoteByKey = new Map<string, PracticeProgress>();
  try {
    const snapshot = await getDocs(practiceProgressCollection(uid));
    snapshot.forEach((d) => {
      remoteByKey.set(d.id, progressFromDoc(d.data()));
    });
  } catch {
    return null;
  }

  const owner = readOwner();
  const ownsDevice = owner === null || owner === uid;
  // Read before the pull below, which writes this account's chapters into storage.
  const uploads = ownsDevice
    ? localProgressKeys().flatMap((key) => {
        const local = loadLocalProgress(key);
        const missing = local ? missingFrom(local, remoteByKey.get(key) ?? EMPTY_PROGRESS) : EMPTY_PROGRESS;
        return isEmptyProgress(missing) ? [] : [{ key, missing }];
      })
    : [];

  let changed = 0;
  for (const [key, remote] of remoteByKey) {
    const local = loadLocalProgress(key) ?? EMPTY_PROGRESS;
    if (!hasNewAnswers(remote, local)) continue;
    writeLocalProgress(key, mergeProgress(remote, local));
    changed += 1;
  }
  if (changed > 0) notifyPracticeProgress();

  if (ownsDevice) {
    await Promise.all(uploads.map(({ key, missing }) => saveFirestoreProgress(uid, key, missing)));
    if (owner === null) claimOwner(uid);
  }
  return changed;
}

export async function saveFirestoreProgress(
  uid: string,
  storageKey: string,
  data: PracticeProgress
): Promise<void> {
  try {
    await setDoc(
      practiceDocRef(uid, storageKey),
      { ...data, updatedAt: serverTimestamp() },
      { merge: true }
    );
    // The profile counts practice answers, so its kept copy (P013) is out of date.
    forgetUserCache(USER_CACHE.profile, uid);
  } catch {
    // fail silently — localStorage is the primary store
  }
}
