// useSignedInData — a signed-in section's data: the last copy this browser kept for the remembered user at once, fresh data once Firebase has answered (P013)
"use client";

import { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import type { UserCacheName } from "@/constants/userCache";
import { getAuthSession, useAuthSession, type AuthSession } from "./authSession";
import { readUserCache, writeUserCache } from "./userDataCache";

type Options<T> = {
  cache: UserCacheName;
  /** Separates entries of one section, such as one per paper. */
  key?: string;
  /** Must keep its identity between renders (module scope or useCallback), or it reloads every render. */
  load: (user: User) => Promise<T>;
  /** Module scope too; guards what comes back out of localStorage. */
  isValid: (value: unknown) => value is T;
  /** Whether a load is good enough to keep for the next visit (module scope; default: always). */
  shouldKeep?: (data: T) => boolean;
  enabled?: boolean;
};

export type SignedInData<T> = {
  session: AuthSession;
  /** Fresh data once loaded, the kept copy before that (and after a failed load), else null. */
  data: T | null;
  fresh: boolean;
  /** The fresh load failed; `data` is whatever copy was kept, possibly null. */
  failed: boolean;
};

type Loaded<T> = { uid: string; key: string; data: T | null; failed: boolean };

export function useSignedInData<T>({ cache, key, load, isValid, shouldKeep, enabled = true }: Options<T>): SignedInData<T> {
  const session = useAuthSession();
  const uid = session.user?.uid ?? null;
  const entry = key ?? "";
  // Only after hydration: during it the session is "unknown" and uid is null, so server HTML
  // and the first client render agree.
  const kept = useMemo(
    () => (enabled && uid ? readUserCache(cache, uid, isValid, key) : null),
    [enabled, uid, cache, key, isValid]
  );
  const firebaseUser = session.confirmed ? session.firebaseUser : null;
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);

  useEffect(() => {
    if (!enabled || !firebaseUser) return;
    const forUid = firebaseUser.uid;
    // Cancelled when the user changes or signs out, so a late answer is neither shown nor
    // written under an account that is no longer signed in. The session check covers the gap
    // between sign-out clearing the caches and React running this cleanup.
    let cancelled = false;
    const stillSignedIn = () => !cancelled && getAuthSession().firebaseUser?.uid === forUid;
    load(firebaseUser).then(
      (data) => {
        if (!stillSignedIn()) return;
        if (shouldKeep?.(data) ?? true) writeUserCache(cache, forUid, data, key);
        setLoaded({ uid: forUid, key: entry, data, failed: false });
      },
      () => {
        if (stillSignedIn()) setLoaded({ uid: forUid, key: entry, data: null, failed: true });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, firebaseUser, load, cache, key, entry, shouldKeep]);

  const mine = loaded !== null && loaded.uid === uid && loaded.key === entry ? loaded : null;
  const fresh = mine !== null && !mine.failed;
  return { session, data: fresh ? mine.data : kept, fresh, failed: mine?.failed ?? false };
}
