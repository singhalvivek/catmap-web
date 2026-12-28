// useReviewPage — what a timed test's review page needs: which screen to show, the saved result on the review screen, and sign-in (P014)
"use client";

import type { SignInLocation } from "@/constants/analyticsEvents";
import type { ResultStore } from "./sectionedTestStore";
import { useStoredResult } from "./useStoredResult";
import { useSignInAction, type SignInAction } from "./useSignInAction";
import { reviewState, type ReviewState } from "./attemptScreen";

export type ReviewPage = ReviewState & { signIn: SignInAction };

export function useReviewPage(results: ResultStore, id: string, signInLocation: SignInLocation): ReviewPage {
  const { session, result, settled } = useStoredResult(results, id);
  const signIn = useSignInAction(signInLocation);
  return { ...reviewState({ status: session.status, result, settled }), signIn };
}
