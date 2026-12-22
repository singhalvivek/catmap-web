// googleSignIn — Google sign-in and sign-out that report to GA4 the same way from every button, and the one error message each button shows
import { getAdditionalUserInfo, signInWithPopup, signOut } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth, googleProvider } from "@/lib/firebase";
import { trackEvent } from "@/app/components/analytics";
import { forgetPracticePull } from "./usePracticeProgressHydration";
import { InAppBrowserError, detectInAppBrowser, openInBrowserPrompt } from "./inAppBrowser";
import { ANALYTICS_EVENT, SIGN_IN_METHOD, type SignInLocation } from "@/constants/analyticsEvents";

const SIGN_IN_FAILED_MESSAGE = "Could not sign in. Please try again.";

// The user closed Google's window or tapped Sign in twice: nothing went wrong.
const DISMISSED_CODES = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

// Rethrows on failure, so each caller decides what to show (see signInErrorMessage).
// signin_completed is sent here, after the popup succeeds, and not from an auth listener:
// Firebase restores a saved session on every page load, which a listener can't tell apart
// from a real sign-in.
export async function signInWithGoogle(location: SignInLocation): Promise<void> {
  trackEvent(ANALYTICS_EVENT.signinClicked, { trigger_location: location });

  // Google refuses sign-in inside Instagram's, LinkedIn's or Telegram's own browser with an
  // error page, so offer to open this page in the real browser before Google is reached.
  const inApp = detectInAppBrowser(navigator.userAgent, navigator.maxTouchPoints);
  if (inApp) {
    trackEvent(ANALYTICS_EVENT.signinFailed, { trigger_location: location, reason: `in_app:${inApp}` });
    openInBrowserPrompt(inApp);
    throw new InAppBrowserError(inApp);
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    trackEvent(ANALYTICS_EVENT.signinCompleted, {
      method: SIGN_IN_METHOD.google,
      is_new_user: getAdditionalUserInfo(result)?.isNewUser ?? false,
      trigger_location: location,
    });
  } catch (error) {
    trackEvent(ANALYTICS_EVENT.signinFailed, {
      trigger_location: location,
      reason: error instanceof FirebaseError ? error.code : "unknown",
    });
    throw error;
  }
}

/** What a sign-in button shows after signInWithGoogle threw; null when there is nothing to say. */
export function signInErrorMessage(error: unknown): string | null {
  if (error instanceof InAppBrowserError) return null;
  if (error instanceof FirebaseError && DISMISSED_CODES.has(error.code)) return null;
  return SIGN_IN_FAILED_MESSAGE;
}

export async function signOutOfGoogle(): Promise<void> {
  await signOut(auth);
  forgetPracticePull();
  trackEvent(ANALYTICS_EVENT.signedOut);
}
