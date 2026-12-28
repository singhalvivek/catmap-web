// attemptScreen — which screen a timed test's page and its review page show, from who is signed in and what is saved, and what the landed event reports (P013, P014)
import type { AuthSession } from "./authSession";
import type { DailyChallengeDraft, DailyChallengeResult } from "../models/dailyChallenge";

export type AttemptScreen = "loading" | "sign_in" | "no_test" | "result" | "resume" | "test";

/** What the reader picked on the resume prompt; null until they pick. */
export type DraftChoice = "resume" | "fresh" | null;

/** A pick on the resume prompt, with the account it was made for. */
export type PickedChoice = { uid: string; choice: Exclude<DraftChoice, null> };

/** A pick counts only for its own account: if Firebase answers with someone else, they are asked. */
export function choiceFor(picked: PickedChoice | null, uid: string | null): DraftChoice {
  return picked !== null && picked.uid === uid ? picked.choice : null;
}

/** The saved draft, only if it belongs to the test on the page (`testId` null: no test). */
export function draftForTest(draft: DailyChallengeDraft | null, testId: string | null): DailyChallengeDraft | null {
  return draft && testId !== null && draft.testId === testId ? draft : null;
}

/** `questions_answered` of the resumed events. A draft read from storage may lack its responses. */
export function answeredCount(draft: DailyChallengeDraft | null): number {
  return draft ? Object.keys(draft.responses ?? {}).length : 0;
}

type AttemptInput = {
  status: AuthSession["status"];
  hasTest: boolean;
  hasResult: boolean;
  hasDraft: boolean;
  choice: DraftChoice;
};

/**
 * The test opens without waiting for the server's answer on a result. Only someone who
 * finished on another device has one there, and for them the page switches to it when it
 * arrives; a second submission is refused by the API (409) either way.
 */
export function attemptScreen({ status, hasTest, hasResult, hasDraft, choice }: AttemptInput): AttemptScreen {
  if (status === "unknown") return "loading";
  if (status === "signed_out") return "sign_in";
  if (!hasTest) return "no_test";
  if (hasResult) return "result";
  if (hasDraft && choice === null) return "resume";
  return "test";
}

/** `auth_state` values of the landed events (daily_challenge_landed, pyq_mock_landed). */
export const LANDED_AUTH_STATE = {
  signedOut: "signed_out",
  signedIn: "signed_in",
  noChallengeToday: "no_challenge_today",
} as const;

type LandedState = {
  auth_state: (typeof LANDED_AUTH_STATE)[keyof typeof LANDED_AUTH_STATE];
  resuming_draft: boolean;
};

/**
 * Built from the data, not the screen: the resume prompt can be answered before the server's
 * answer settles the page, and a reader who had a draft still landed resuming it.
 */
export function landedState(screen: Exclude<AttemptScreen, "loading">, hasDraft: boolean): LandedState {
  if (screen === "sign_in") return { auth_state: LANDED_AUTH_STATE.signedOut, resuming_draft: false };
  if (screen === "no_test") return { auth_state: LANDED_AUTH_STATE.noChallengeToday, resuming_draft: false };
  if (screen === "result") return { auth_state: LANDED_AUTH_STATE.signedIn, resuming_draft: false };
  return { auth_state: LANDED_AUTH_STATE.signedIn, resuming_draft: hasDraft };
}

/** A review page's screen, carrying the result when there is one to review. */
export type ReviewState =
  | { screen: "loading" }
  | { screen: "sign_in" }
  | { screen: "no_result" }
  | { screen: "review"; result: DailyChallengeResult };

type ReviewInput = {
  status: AuthSession["status"];
  result: DailyChallengeResult | null;
  /** From useStoredResult: the result is known for sure. */
  settled: boolean;
};

/** A result on this device shows at once; with none, the page waits for the server's answer. */
export function reviewState({ status, result, settled }: ReviewInput): ReviewState {
  if (!result && !settled) return { screen: "loading" };
  if (status === "signed_out") return { screen: "sign_in" };
  if (!result) return { screen: "no_result" };
  return { screen: "review", result };
}
