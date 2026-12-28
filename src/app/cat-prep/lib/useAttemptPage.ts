// useAttemptPage — what a timed test's page needs: saved result, draft and resume prompt, sign-in, landed and resumed events, and when the test may track or save (P014)
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";
import type { SignInLocation } from "@/constants/analyticsEvents";
import { trackEvent } from "@/app/components/analytics";
import type { ResultStore } from "./sectionedTestStore";
import { useStoredResult } from "./useStoredResult";
import { useSignInAction, type SignInAction } from "./useSignInAction";
import {
  answeredCount,
  attemptScreen,
  choiceFor,
  draftForTest,
  landedState,
  type AttemptScreen,
  type PickedChoice,
} from "./attemptScreen";

/** One feature's stores, sign-in location and events. */
export type AttemptPageConfig = {
  results: ResultStore;
  drafts: {
    get: (uid: string, id: string) => DailyChallengeDraft | null;
    clear: (uid: string, id: string) => void;
  };
  signInLocation: SignInLocation;
  events: {
    landed: string;
    resumed: string;
    /** The parameter both events report the test's id in. */
    idParam: string;
  };
};

export type AttemptPage = {
  uid: string | null;
  screen: AttemptScreen;
  priorResult: DailyChallengeResult | null;
  signIn: SignInAction;
  resume: () => void;
  startFresh: () => void;
  /** The test view's props apart from the test itself; key it by uid. */
  testView: { initialState: DailyChallengeDraft | undefined; trackStart: boolean; canSave: boolean };
};

/** `testId` is the test on the page, or null when there is none (no Daily Challenge today). */
export function useAttemptPage(config: AttemptPageConfig, id: string, testId: string | null): AttemptPage {
  const { results, drafts, signInLocation, events } = config;
  // Each dependency is a function or string, so a config written inline still reads the draft
  // once per account and test, not on every render.
  const { get: getDraft, clear: clearDraft } = drafts;
  const { landed, resumed, idParam } = events;
  const { session, result: priorResult, settled } = useStoredResult(results, id);
  const signIn = useSignInAction(signInLocation);
  const uid = session.user?.uid ?? null;
  const [picked, setPicked] = useState<PickedChoice | null>(null);
  const choice = choiceFor(picked, uid);
  const landedFired = useRef(false);

  const storedDraft = useMemo(() => (uid ? getDraft(uid, id) : null), [getDraft, uid, id]);
  const draft = draftForTest(storedDraft, testId);
  const screen = attemptScreen({
    status: session.status,
    hasTest: testId !== null,
    hasResult: priorResult !== null,
    hasDraft: draft !== null,
    choice,
  });
  const isFirebaseUser = uid !== null && session.firebaseUser?.uid === uid;

  // Once, with the final state: after Firebase has answered and the result is known, so a
  // remembered user whose session has ended is counted as signed out, not signed in.
  useEffect(() => {
    if (landedFired.current || !session.confirmed || !settled || screen === "loading") return;
    landedFired.current = true;
    trackEvent(landed, { [idParam]: id, ...landedState(screen, draft !== null) });
  }, [landed, idParam, session.confirmed, settled, screen, id, draft]);

  const resume = () => {
    trackEvent(resumed, { [idParam]: id, questions_answered: answeredCount(draft) });
    if (uid) setPicked({ uid, choice: "resume" });
  };

  const startFresh = () => {
    if (!uid) return;
    // Deleted only for Firebase's own user. Before it has answered, the fresh test's first
    // autosave (once Firebase confirms this user) overwrites the draft, and a remembered user
    // who turns out to be someone else keeps theirs.
    if (isFirebaseUser) clearDraft(uid, id);
    setPicked({ uid, choice: "fresh" });
  };

  return {
    uid,
    screen,
    priorResult,
    signIn,
    resume,
    startFresh,
    testView: {
      initialState: choice === "resume" && draft ? draft : undefined,
      trackStart: session.confirmed && settled,
      canSave: isFirebaseUser,
    },
  };
}
