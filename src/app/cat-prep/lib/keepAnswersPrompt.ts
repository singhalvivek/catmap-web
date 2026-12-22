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

// Page-wide, so every question list on a page agrees: a paper renders one list per section,
// and a strip in each, or a "Not now" that hid only one of them, would be wrong.
let dismissedAt: number | null = null;
let lastCheckedAnchor: string | null = null;
const promptListeners = new Set<() => void>();

function notifyPrompt() {
  promptListeners.forEach((listener) => listener());
}

function subscribePrompt(onChange: () => void): () => void {
  promptListeners.add(onChange);
  return () => {
    promptListeners.delete(onChange);
  };
}

function getDismissedAt(): number {
  if (dismissedAt === null) dismissedAt = readDismissedAt();
  return dismissedAt;
}

function dismissStage(stage: number) {
  try {
    localStorage.setItem(DISMISSED_KEY, String(stage));
  } catch {
    // storage unavailable: hidden for this page only
  }
  dismissedAt = stage;
  notifyPrompt();
}

/** Records the question just checked, so a long list shows the strip under it and nowhere else. */
export function markChecked(anchor: string): void {
  lastCheckedAnchor = anchor;
  notifyPrompt();
}

export function useLastCheckedAnchor(): string | null {
  return useSyncExternalStore(subscribePrompt, () => lastCheckedAnchor, () => null);
}

export type KeepAnswersPrompt = { stage: number; checkedCount: number; dismiss: () => void } | null;

export function useKeepAnswersPrompt(): KeepAnswersPrompt {
  const checkedCount = useSyncExternalStore(subscribe, getCount, () => 0);
  const dismissed = useSyncExternalStore(subscribePrompt, getDismissedAt, () => 0);
  // Unknown until Firebase has restored any saved session, so a signed-in user never sees it flash.
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (user) => setSignedOut(user === null)), []);

  const stage = signedOut ? keepAnswersStage(checkedCount, dismissed) : null;
  if (stage === null) return null;
  return { stage, checkedCount, dismiss: () => dismissStage(stage) };
}
