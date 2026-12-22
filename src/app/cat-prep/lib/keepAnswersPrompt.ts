// keepAnswersPrompt — when the "keep your answers" sign-in strip shows in practice: signed out, after 5 checked answers, and once more at 20
"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  countCheckedAnswers,
  practiceProgressVersion,
  subscribePracticeProgress,
} from "./practiceProgressStore";

/** The checked-answer counts the strip appears at. "Not now" at one keeps it away until the next. */
export const KEEP_ANSWERS_STAGES = [5, 20] as const;

// localStorage: the stage last dismissed with "Not now".
const DISMISSED_KEY = "sn_keep_answers_dismissed";

/** The stage to show the strip for, or null: the highest stage reached that is above the last one dismissed. */
export function keepAnswersStage(checkedCount: number, dismissedAt: number): number | null {
  const reached = KEEP_ANSWERS_STAGES.filter((stage) => checkedCount >= stage && stage > dismissedAt);
  return reached.length > 0 ? reached[reached.length - 1] : null;
}

function readDismissedAt(): number {
  try {
    return Number(localStorage.getItem(DISMISSED_KEY)) || 0;
  } catch {
    return 0;
  }
}

// Cached by the store's version, so a render doesn't re-read every chapter from storage.
let cachedCount = 0;
let cachedVersion = -1;
function getCount(): number {
  const version = practiceProgressVersion();
  if (version !== cachedVersion) {
    cachedCount = countCheckedAnswers();
    cachedVersion = version;
  }
  return cachedCount;
}

function subscribe(onChange: () => void): () => void {
  // Deferred: usePracticeProgress writes inside a state updater, so the store notifies while
  // the player is rendering, and re-rendering this strip right then is a React error.
  const invalidate = () => {
    cachedVersion = -1;
    queueMicrotask(onChange);
  };
  const unsubscribe = subscribePracticeProgress(invalidate);
  window.addEventListener("storage", invalidate);
  return () => {
    unsubscribe();
    window.removeEventListener("storage", invalidate);
  };
}

export type KeepAnswersPrompt = { stage: number; checkedCount: number; dismiss: () => void } | null;

export function useKeepAnswersPrompt(): KeepAnswersPrompt {
  const checkedCount = useSyncExternalStore(subscribe, getCount, () => 0);
  // Unknown until Firebase has restored any saved session, so a signed-in user never sees it flash.
  const [signedOut, setSignedOut] = useState(false);
  const [dismissedAt, setDismissedAt] = useState(0);

  // Storage is read in the auth callback, which runs once Firebase is ready on the client.
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        setDismissedAt(readDismissedAt());
        setSignedOut(user === null);
      }),
    []
  );

  const stage = signedOut ? keepAnswersStage(checkedCount, dismissedAt) : null;
  if (stage === null) return null;
  return {
    stage,
    checkedCount,
    dismiss: () => {
      try {
        localStorage.setItem(DISMISSED_KEY, String(stage));
      } catch {
        // storage unavailable: hidden for this page only
      }
      setDismissedAt(stage);
    },
  };
}
