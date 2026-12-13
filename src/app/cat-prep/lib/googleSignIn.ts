// googleSignIn — Google sign-in and sign-out that report to GA4 the same way from every button
import { getAdditionalUserInfo, signInWithPopup, signOut } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth, googleProvider } from "@/lib/firebase";
import { trackEvent } from "@/app/components/analytics";
import { forgetPracticePull } from "./usePracticeProgressHydration";
import { ANALYTICS_EVENT, SIGN_IN_METHOD, type SignInLocation } from "@/constants/analyticsEvents";

// Rethrows on failure, so each caller keeps its own error message. signin_completed is sent
// here, after the popup succeeds, and not from an auth listener: Firebase restores a saved
// session on every page load, which a listener can't tell apart from a real sign-in.
export async function signInWithGoogle(location: SignInLocation): Promise<void> {
  trackEvent(ANALYTICS_EVENT.signinClicked, { trigger_location: location });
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

export async function signOutOfGoogle(): Promise<void> {
  await signOut(auth);
  forgetPracticePull();
  trackEvent(ANALYTICS_EVENT.signedOut);
}
