// attemptScreen — which screen a timed test's page shows, from who is signed in and what is saved, and what its landed event reports (P013)
import type { AuthSession } from "./authSession";

export type AttemptScreen = "loading" | "sign_in" | "no_test" | "result" | "resume" | "test";

/** What the reader picked on the resume prompt; null until they pick. */
export type DraftChoice = "resume" | "fresh" | null;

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
