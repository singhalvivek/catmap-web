// practiceProgressStore — localStorage + Firestore helpers for practice attempt persistence
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, type DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";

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

function practiceDocRef(uid: string, storageKey: string) {
  return doc(db, "users", uid, "practiceProgress", storageKey);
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

/*
 * Copies this account's saved answers into localStorage. The Continue strip, the practice
 * index and the PYQ summary read only localStorage, so on a device that has never opened a
 * chapter (or whose site data was cleared) they stayed empty after sign-in while Firestore
 * held everything. Local answers win where both exist, so this can never replace work done
 * on this device with an older snapshot, and nothing is deleted.
 *
 * Resolves to how many chapters gained answers, or null when Firestore could not be read.
 * Subscribers are told once however many chapters changed, and not at all if none did.
 */
export async function hydrateLocalFromFirestore(uid: string): Promise<number | null> {
  try {
    const snapshot = await getDocs(collection(db, "users", uid, "practiceProgress"));
    let changed = 0;
    snapshot.forEach((d) => {
      const remote = progressFromDoc(d.data());
      const local = loadLocalProgress(d.id) ?? EMPTY_PROGRESS;
      if (!hasNewAnswers(remote, local)) return;
      writeLocalProgress(d.id, mergeProgress(remote, local));
      changed += 1;
    });
    if (changed > 0) notifyPracticeProgress();
    return changed;
  } catch {
    return null;
  }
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
  } catch {
    // fail silently — localStorage is the primary store
  }
}
