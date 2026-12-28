// signInScreen — what the split sign-in says for each Sign in button that opens it, and what the dialog does once Google answers (P018)
import { SIGN_IN_LOCATION, type SignInLocation } from "@/constants/analyticsEvents";
import type { SignInOutcome } from "../../lib/useSignInAction";
import { InAppBrowserError } from "../../lib/inAppBrowser";

/** Where the sign-in was asked for, and the heading and reason it opens with there. */
export type SignInPrompt = {
  location: SignInLocation;
  title: string;
  /** What the account unlocks here, in one or two sentences. */
  reason: string;
};

/** The buttons that open the dialog; the sign-in pages write their own heading and reason. */
export const SIGN_IN_PROMPT = {
  header: {
    location: SIGN_IN_LOCATION.header,
    title: "Sign in to StudyNaksha",
    reason:
      "One free account keeps your streak, mock scores and syllabus progress together, on every phone and laptop you use.",
  },
  dailyChallengeCard: {
    location: SIGN_IN_LOCATION.dailyChallengeCard,
    title: "Sign in to take today's challenge",
    reason: "Your score and streak are saved to your account, with every solution to go back through later.",
  },
  practiceStrip: {
    location: SIGN_IN_LOCATION.practiceStrip,
    title: "Keep your answers",
    reason:
      "Sign in and the answers you have checked follow you to any phone or laptop, and show in your profile.",
  },
  topicMarking: {
    location: SIGN_IN_LOCATION.catPrepGate,
    title: "Sign in to save your progress",
    reason: "Mark topics as you read them and your progress follows you to every device. It's free.",
  },
} as const satisfies Record<string, SignInPrompt>;

/** Signed in, or the open-in-browser prompt took over; any other failure stays open with its message, to try again. */
export function dialogClosesAfter(outcome: SignInOutcome): boolean {
  return outcome.ok || outcome.error instanceof InAppBrowserError;
}
