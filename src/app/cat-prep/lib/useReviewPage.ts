// useReviewPage — what a timed test's review page needs: the saved result, which screen to show, and sign-in (P014)
"use client";

import type { DailyChallengeResult } from "../models/dailyChallenge";
import type { SignInLocation } from "@/constants/analyticsEvents";
import type { ResultStore } from "./sectionedTestStore";
import { useStoredResult } from "./useStoredResult";
import { useSignInAction, type SignInAction } from "./useSignInAction";
import { reviewScreen, type ReviewScreen } from "./attemptScreen";

export type ReviewPage = {
  screen: ReviewScreen;
  result: DailyChallengeResult | null;
  signIn: SignInAction;
};

export function useReviewPage(results: ResultStore, id: string, signInLocation: SignInLocation): ReviewPage {
  const { session, result, settled } = useStoredResult(results, id);
  const signIn = useSignInAction(signInLocation);
  return {
    screen: reviewScreen({ status: session.status, hasResult: result !== null, settled }),
    result,
    signIn,
  };
}
