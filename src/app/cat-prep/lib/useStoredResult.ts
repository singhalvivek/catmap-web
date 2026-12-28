// useStoredResult — a timed test's saved result for whoever is signed in: this device's copy at once, the account's once Firebase has answered (P013)
"use client";

import { useEffect, useMemo, useState } from "react";
import type { DailyChallengeResult } from "../models/dailyChallenge";
import type { ResultStore } from "./sectionedTestStore";
import { useAuthSession, type AuthSession } from "./authSession";

export type StoredResult = {
  session: AuthSession;
  result: DailyChallengeResult | null;
  /** The result is known for sure: found on this device, answered by the server, or nobody is signed in. */
  settled: boolean;
};

type RemoteAnswer = { uid: string; id: string; result: DailyChallengeResult | null };

/**
 * `id` is null until the caller knows which test it is (the Daily Dose card learns the date
 * from the server). The server is asked only when this device has no copy, the rule
 * getStoredResult has always followed, so on the device the test was taken on nothing waits.
 */
export function useStoredResult(store: ResultStore, id: string | null): StoredResult {
  const session = useAuthSession();
  const uid = session.user?.uid ?? null;
  // Read once per account and test: a result this page itself saves (the test finishing here)
  // is shown by the test view, not re-read from here.
  const local = useMemo(() => (uid && id ? store.readLocal(uid, id) : null), [store, uid, id]);
  const confirmedUid = session.confirmed ? session.firebaseUser?.uid ?? null : null;
  const [remote, setRemote] = useState<RemoteAnswer | null>(null);

  useEffect(() => {
    if (!confirmedUid || !id || local) return;
    let cancelled = false;
    // A failed lookup settles as "no result", as getStoredResult has always treated it.
    store
      .fetch(confirmedUid, id)
      .catch(() => null)
      .then((result) => {
        if (!cancelled) setRemote({ uid: confirmedUid, id, result });
      });
    return () => {
      cancelled = true;
    };
  }, [store, confirmedUid, id, local]);

  const answered = remote !== null && remote.uid === uid && remote.id === id ? remote : null;
  return {
    session,
    result: local ?? answered?.result ?? null,
    settled: session.status === "signed_out" || local !== null || answered !== null,
  };
}
