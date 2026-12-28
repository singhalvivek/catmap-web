// ProgressContext — single source of truth for user progress; the copy kept from the last visit shows before Firebase answers (P013)
"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { USER_CACHE } from "@/constants/userCache";
import { ProgressStatus } from "../models/progress";
import { getAllProgressStatuses, setProgressStatus } from "./progressStore";
import { confirmedUser, getAuthSession } from "./authSession";
import { useSignedInData } from "./useSignedInData";
import { forgetUserCache, readUserCache, writeUserCache } from "./userDataCache";
import { isProgressMap, type ProgressMap } from "./progressMap";

/** "sign_in" when the remembered user turns out to have no Firebase session. */
export type ProgressSave = "saved" | "failed" | "sign_in";

type ProgressContextValue = {
  progress: ProgressMap;
  updateProgress: (nodeId: number, status: ProgressStatus) => Promise<ProgressSave>;
  isLoggedIn: boolean;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

const loadProgress = (user: User): Promise<ProgressMap> => getAllProgressStatuses(user.uid);

const EMPTY: ProgressMap = {};

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const { session, data } = useSignedInData({
    cache: USER_CACHE.learnProgress,
    load: loadProgress,
    isValid: isProgressMap,
  });
  const uid = session.user?.uid ?? null;
  // This visit's changes, over whatever was loaded or kept; tied to the account they were made by.
  const [edits, setEdits] = useState<{ uid: string; map: ProgressMap } | null>(null);
  const progress = useMemo<ProgressMap>(() => {
    if (!uid) return EMPTY;
    const mine = edits !== null && edits.uid === uid ? edits.map : EMPTY;
    return { ...(data ?? EMPTY), ...mine };
  }, [uid, data, edits]);

  async function updateProgress(nodeId: number, status: ProgressStatus): Promise<ProgressSave> {
    // A click before Firebase has answered waits for it rather than failing as signed out.
    const user = await confirmedUser();
    if (!user) return "sign_in";

    try {
      await setProgressStatus(user.uid, nodeId, status);
      setEdits((prev) => ({
        uid: user.uid,
        map: { ...(prev !== null && prev.uid === user.uid ? prev.map : EMPTY), [nodeId]: status },
      }));
      // Keep the copy for the next visit in step (only a whole copy: a lone topic would read as
      // the user's entire progress), and drop the profile's, which counts topics; not if the
      // user signed out while the save was in flight, which cleared both.
      if (getAuthSession().firebaseUser?.uid !== user.uid) return "saved";
      const kept = readUserCache(USER_CACHE.learnProgress, user.uid, isProgressMap);
      if (kept) writeUserCache(USER_CACHE.learnProgress, user.uid, { ...kept, [nodeId]: status });
      forgetUserCache(USER_CACHE.profile, user.uid);
      return "saved";
    } catch (error) {
      console.error("Failed to save progress to Firestore", error);
      return "failed";
    }
  }

  return (
    <ProgressContext.Provider value={{ progress, updateProgress, isLoggedIn: Boolean(session.user) }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgressContext(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgressContext must be used within ProgressProvider");
  return ctx;
}
