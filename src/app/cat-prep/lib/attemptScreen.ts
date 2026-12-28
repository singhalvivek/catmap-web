// attemptScreen — which screen a timed test's page shows, from who is signed in and what is saved (P013)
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
