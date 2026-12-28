// googleSignIn — Google sign-in (popup, redirect or Google Identity Services) and sign-out (which clears this browser's saved tests), reported to GA4 the same way from every button, and the one error message each button shows
import {
  GoogleAuthProvider,
  getAdditionalUserInfo,
  getRedirectResult,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth, googleProvider } from "@/lib/firebase";
import { trackEvent } from "@/app/components/analytics";
import { forgetPracticePull } from "./usePracticeProgressHydration";
import { clearSavedTests } from "./sectionedTestStore";
import { SIGNED_OUT_KEY } from "@/constants/userCache";
import { InAppBrowserError, detectInAppBrowser, openInBrowserPrompt } from "./inAppBrowser";
import {
  GIS_FAILURE,
  GoogleIdentityError,
  isGoogleIdentityReady,
  preloadGoogleIdentity,
  requestGoogleAccessToken,
} from "./googleIdentity";
import {
  ANALYTICS_EVENT,
  SIGN_IN_FLOW,
  SIGN_IN_LOCATION,
  SIGN_IN_METHOD,
  type SignInFlow,
  type SignInLocation,
} from "@/constants/analyticsEvents";

const SIGN_IN_FAILED_MESSAGE = "Could not sign in. Please try again.";
const BLOCKED_MESSAGE =
  "Sign-in was blocked before Google could load. An ad blocker, privacy extension or network filter usually does this. Allow apis.google.com, or try another browser.";
const NETWORK_MESSAGE = "The connection dropped during sign-in. Please try again.";

// sessionStorage: where a redirect sign-in started, kept across the trip to Google and back.
const PENDING_REDIRECT_KEY = "sn_signin_redirect";
const MESSAGE_LIMIT = 100;

const AUTH_CODE = {
  internalError: "auth/internal-error",
  networkFailed: "auth/network-request-failed",
} as const;

// The user closed Google's window or tapped Sign in twice: nothing went wrong.
const DISMISSED_CODES = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"]);
const POPUP_BLOCKED_CODES = new Set(["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"]);

/** Thrown once the page is on its way to Google: there is nothing to show, the page is leaving. */
export class SignInRedirecting extends Error {
  constructor() {
    super("Redirecting to Google to sign in");
    this.name = "SignInRedirecting";
  }
}

// Phones and tablets: a full-page redirect works where a popup (a new tab there) often
// doesn't. Safe because authDomain is our own origin, served through the /__/auth proxy.
function prefersRedirect(): boolean {
  return window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 1024;
}

function errorCode(error: unknown): string {
  if (error instanceof FirebaseError) return error.code;
  if (error instanceof GoogleIdentityError) return `gis/${error.detail}`;
  return "unknown";
}

/** The reader closed Google's window or tapped Sign in twice: nothing went wrong. */
function isDismissed(error: unknown): boolean {
  if (error instanceof GoogleIdentityError) return error.kind === GIS_FAILURE.dismissed;
  return error instanceof FirebaseError && DISMISSED_CODES.has(error.code);
}

// fallback: the failure was a blocked popup and the redirect was tried next, so a funnel
// can leave it out of real failures. A dismissal is reported as signin_cancelled instead:
// counted as a failure, it made sign-in look broken when people had only changed their mind.
function reportFailed(location: SignInLocation, flow: SignInFlow, error: unknown, fallback?: SignInFlow) {
  if (isDismissed(error)) {
    trackEvent(ANALYTICS_EVENT.signinCancelled, { trigger_location: location, flow, reason: errorCode(error) });
    return;
  }
  trackEvent(ANALYTICS_EVENT.signinFailed, {
    trigger_location: location,
    flow,
    reason: errorCode(error),
    message: error instanceof Error ? error.message.slice(0, MESSAGE_LIMIT) : "",
    ...(fallback ? { fallback } : {}),
  });
}

function reportCompleted(result: UserCredential, location: SignInLocation, flow: SignInFlow) {
  trackEvent(ANALYTICS_EVENT.signinCompleted, {
    method: SIGN_IN_METHOD.google,
    flow,
    is_new_user: getAdditionalUserInfo(result)?.isNewUser ?? false,
    trigger_location: location,
  });
}

/** Gets the desktop sign-in ready before the click (see preloadGoogleIdentity). Phones redirect and need nothing. */
export function preloadSignIn(): void {
  if (!prefersRedirect()) preloadGoogleIdentity();
}

// Firebase's signInWithRedirect never resolves (the page leaves), so it isn't awaited: the
// button is told at once, and isn't left on "Signing in…" if the user comes Back from Google.
function startRedirect(location: SignInLocation): never {
  sessionStorage.setItem(PENDING_REDIRECT_KEY, location);
  signInWithRedirect(auth, googleProvider).catch((error: unknown) => {
    sessionStorage.removeItem(PENDING_REDIRECT_KEY);
    reportFailed(location, SIGN_IN_FLOW.redirect, error);
  });
  throw new SignInRedirecting();
}

async function signInWithGoogleIdentity(location: SignInLocation): Promise<void> {
  // Must be the first await: the popup only opens inside the click.
  const tokenRequest = requestGoogleAccessToken();
  let accessToken: string;
  try {
    accessToken = await tokenRequest;
  } catch (error) {
    const blocked = error instanceof GoogleIdentityError && error.kind === GIS_FAILURE.popupBlocked;
    reportFailed(location, SIGN_IN_FLOW.gis, error, blocked ? SIGN_IN_FLOW.redirect : undefined);
    if (blocked) return startRedirect(location);
    throw error;
  }
  try {
    const result = await signInWithCredential(auth, GoogleAuthProvider.credential(null, accessToken));
    reportCompleted(result, location, SIGN_IN_FLOW.gis);
  } catch (error) {
    reportFailed(location, SIGN_IN_FLOW.gis, error);
    // Not a blocked script (GIS got this far), so the blocker message in signInErrorMessage
    // would be wrong: report it as a plain GIS failure.
    throw new GoogleIdentityError(GIS_FAILURE.failed, errorCode(error));
  }
}

async function signInWithFirebasePopup(location: SignInLocation): Promise<void> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    reportCompleted(result, location, SIGN_IN_FLOW.popup);
  } catch (error) {
    const blocked = error instanceof FirebaseError && POPUP_BLOCKED_CODES.has(error.code);
    reportFailed(location, SIGN_IN_FLOW.popup, error, blocked ? SIGN_IN_FLOW.redirect : undefined);
    if (blocked) return startRedirect(location);
    throw error;
  }
}

/**
 * Rethrows on failure, so each caller decides what to show (see signInErrorMessage).
 * signin_completed is sent here and not from an auth listener: Firebase restores a saved
 * session on every page load, which a listener can't tell apart from a real sign-in.
 *
 * Which way, in order: an app's own browser gets the open-in-browser prompt (Google blocks
 * sign-in there); a phone or tablet goes to Google full-page; a desktop uses Google Identity
 * Services when it has loaded (it doesn't need apis.google.com, which blockers stop), else
 * Firebase's popup. A blocked popup falls back to the redirect.
 */
export async function signInWithGoogle(location: SignInLocation): Promise<void> {
  const inApp = detectInAppBrowser(navigator.userAgent, navigator.maxTouchPoints);
  const flow: SignInFlow = inApp
    ? SIGN_IN_FLOW.inApp
    : prefersRedirect()
      ? SIGN_IN_FLOW.redirect
      : isGoogleIdentityReady()
        ? SIGN_IN_FLOW.gis
        : SIGN_IN_FLOW.popup;
  trackEvent(ANALYTICS_EVENT.signinClicked, { trigger_location: location, flow });

  if (inApp) {
    trackEvent(ANALYTICS_EVENT.signinFailed, { trigger_location: location, flow, reason: `in_app:${inApp}` });
    openInBrowserPrompt(inApp);
    throw new InAppBrowserError(inApp);
  }
  if (flow === SIGN_IN_FLOW.redirect) return startRedirect(location);
  if (flow === SIGN_IN_FLOW.gis) return signInWithGoogleIdentity(location);
  return signInWithFirebasePopup(location);
}

function isSignInLocation(value: string | null): value is SignInLocation {
  return Object.values(SIGN_IN_LOCATION).some((known) => known === value);
}

/**
 * Finishes a redirect sign-in after Google sends the user back. Does nothing (and loads
 * nothing from Google) unless this tab started one. The header calls it on every page, and
 * the auth listeners pick the user up as usual; this only reports the outcome.
 */
export async function completeRedirectSignIn(): Promise<void> {
  const location = sessionStorage.getItem(PENDING_REDIRECT_KEY);
  if (location === null) return;
  sessionStorage.removeItem(PENDING_REDIRECT_KEY);
  const startedAt = isSignInLocation(location) ? location : SIGN_IN_LOCATION.header;
  try {
    const result = await getRedirectResult(auth);
    if (result) reportCompleted(result, startedAt, SIGN_IN_FLOW.redirect);
  } catch (error) {
    reportFailed(startedAt, SIGN_IN_FLOW.redirect, error);
    throw error;
  }
}

/** What a sign-in button shows after signInWithGoogle threw; null when there is nothing to say. */
export function signInErrorMessage(error: unknown): string | null {
  if (error instanceof InAppBrowserError || error instanceof SignInRedirecting || isDismissed(error)) return null;
  if (!(error instanceof FirebaseError)) return SIGN_IN_FAILED_MESSAGE;
  if (error.code === AUTH_CODE.internalError) return BLOCKED_MESSAGE;
  if (error.code === AUTH_CODE.networkFailed) return NETWORK_MESSAGE;
  return SIGN_IN_FAILED_MESSAGE;
}

function setSignedOutMark(on: boolean): void {
  try {
    if (on) localStorage.setItem(SIGNED_OUT_KEY, "1");
    else localStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // storage unavailable: no other tab can have saved a test either
  }
}

/**
 * The sign-out is marked before Firebase signs out, so a tab that hears of it first still finds
 * the mark and clears its saved tests (authSession); the mark is taken back if the sign-out
 * fails, which then changes nothing. This browser's saved tests are cleared only once Firebase
 * has signed out. An expired session leaves no mark and keeps an unfinished draft. The kept
 * figures go in authSession, on the null this sign-out triggers.
 */
export async function signOutOfGoogle(): Promise<void> {
  setSignedOutMark(true);
  try {
    await signOut(auth);
  } catch (error) {
    setSignedOutMark(false);
    throw error;
  }
  clearSavedTests();
  forgetPracticePull();
  trackEvent(ANALYTICS_EVENT.signedOut);
}
