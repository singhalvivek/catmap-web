// usePracticeProgressHydration — once per page load after sign-in, pulls the account's saved practice answers into localStorage, then uploads the device's answers into the plan's answer log
"use client";

import { useEffect } from "react";
import type { User } from "firebase/auth";
import { hydrateLocalFromFirestore } from "./practiceProgressStore";
import { importDeviceAnswers } from "./answerReport";

/*
 * Module-level, not sessionStorage: the case this exists for is a user who clears site data
 * and signs in again in the same tab, and a sessionStorage flag would say "already done".
 * A failed read is not recorded, so the next mount tries again. Sign-in is a popup, so the
 * page is never reloaded between a sign-out and the next sign-in: signing out has to clear
 * this itself (forgetPracticePull), or the same account signing back in would be skipped.
 */
const pulledThisLoad = new Set<string>();

export function forgetPracticePull(): void {
  pulledThisLoad.clear();
}

export function usePracticeProgressHydration(user: User | null): void {
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!uid || pulledThisLoad.has(uid)) return;
    pulledThisLoad.add(uid);
    hydrateLocalFromFirestore(uid).then((changed) => {
      if (changed === null) {
        pulledThisLoad.delete(uid);
        return;
      }
      // After the pull, so answers saved on other devices are uploaded from this one too.
      importDeviceAnswers(uid).catch(() => {});
    });
  }, [uid]);
}
