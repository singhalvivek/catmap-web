// googleSignIn.test — each device gets the right way to Google (prompt, redirect, GIS, popup), blocked popups fall back to the redirect, a redirect is finished once, each failure maps to the message a button shows, and only a successful sign-out clears saved tests
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const firebase = vi.hoisted(() => ({
  GoogleAuthProvider: { credential: vi.fn((idToken: string | null, accessToken: string) => ({ idToken, accessToken })) },
  getAdditionalUserInfo: vi.fn(() => ({ isNewUser: true })),
  getRedirectResult: vi.fn(),
  signInWithCredential: vi.fn(),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signOut: vi.fn(),
}));
const gis = vi.hoisted(() => ({
  isGoogleIdentityReady: vi.fn(() => false),
  preloadGoogleIdentity: vi.fn(),
  requestGoogleAccessToken: vi.fn(),
}));
const trackEvent = vi.hoisted(() => vi.fn());
const clearSavedTests = vi.hoisted(() => vi.fn());

vi.mock("firebase/auth", () => firebase);
vi.mock("firebase/app", () => ({
  FirebaseError: class FirebaseError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  },
}));
vi.mock("@/lib/firebase", () => ({ auth: {}, googleProvider: {} }));
vi.mock("@/app/components/analytics", () => ({ trackEvent }));
vi.mock("../app/cat-prep/lib/usePracticeProgressHydration", () => ({ forgetPracticePull: vi.fn() }));
vi.mock("../app/cat-prep/lib/sectionedTestStore", () => ({ clearSavedTests }));
vi.mock("../app/cat-prep/lib/googleIdentity", async () => {
  // A stand-in error class and the real kinds; the module under test imports this mock, so
  // its instanceof checks see the same class as the tests.
  class GoogleIdentityError extends Error {
    constructor(readonly kind: string, readonly detail: string) {
      super(detail);
    }
  }
  return {
    ...gis,
    GoogleIdentityError,
    GIS_FAILURE: { popupBlocked: "popup_failed_to_open", dismissed: "dismissed", failed: "failed" },
  };
});

const { FirebaseError } = await import("firebase/app");
const { GoogleIdentityError } = await import("../app/cat-prep/lib/googleIdentity");
const { signInWithGoogle, signInErrorMessage, completeRedirectSignIn, preloadSignIn, signOutOfGoogle, SignInRedirecting } =
  await import("../app/cat-prep/lib/googleSignIn");
const { InAppBrowserError, closeInBrowserPrompt } = await import("../app/cat-prep/lib/inAppBrowser");
const { SIGNED_OUT_KEY } = await import("../constants/userCache");

const UA = {
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.4.20.95",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  chromeDesktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const store = new Map<string, string>();
const local = new Map<string, string>();
function setDevice(device: "phone" | "desktop", userAgent: string) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints: device === "phone" ? 5 : 0 });
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: device === "phone" }),
    innerWidth: device === "phone" ? 390 : 1440,
  });
}
afterEach(() => vi.unstubAllGlobals());

const eventsNamed = (name: string) => trackEvent.mock.calls.filter(([event]) => event === name).map(([, params]) => params);

beforeEach(() => {
  Object.values(firebase).forEach((fn) => "mockReset" in fn && fn.mockReset());
  firebase.getAdditionalUserInfo.mockReturnValue({ isNewUser: true });
  // The real one never settles: the page leaves for Google.
  firebase.signInWithRedirect.mockReturnValue(new Promise(() => {}));
  gis.isGoogleIdentityReady.mockReset().mockReturnValue(false);
  gis.requestGoogleAccessToken.mockReset();
  gis.preloadGoogleIdentity.mockReset();
  trackEvent.mockReset();
  clearSavedTests.mockReset();
  store.clear();
  local.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  vi.stubGlobal("localStorage", {
    setItem: (key: string, value: string) => local.set(key, value),
    removeItem: (key: string) => local.delete(key),
  });
  closeInBrowserPrompt();
});

describe("signInWithGoogle", () => {
  it("never reaches Google inside an app's own browser, and reports why", async () => {
    setDevice("phone", UA.instagramIos);
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(InAppBrowserError);
    expect(firebase.signInWithPopup).not.toHaveBeenCalled();
    expect(firebase.signInWithRedirect).not.toHaveBeenCalled();
    expect(eventsNamed("signin_failed")).toEqual([
      { trigger_location: "header", flow: "in_app", reason: "in_app:instagram" },
    ]);
  });

  it("sends a phone to Google full-page and remembers where it started", async () => {
    setDevice("phone", UA.chromeAndroid);
    gis.isGoogleIdentityReady.mockReturnValue(true);
    await expect(signInWithGoogle("pyq_mock_gate")).rejects.toBeInstanceOf(SignInRedirecting);
    expect(firebase.signInWithRedirect).toHaveBeenCalledTimes(1);
    expect(firebase.signInWithPopup).not.toHaveBeenCalled();
    expect(gis.requestGoogleAccessToken).not.toHaveBeenCalled();
    expect(store.get("sn_signin_redirect")).toBe("pyq_mock_gate");
    expect(eventsNamed("signin_clicked")).toEqual([{ trigger_location: "pyq_mock_gate", flow: "redirect" }]);
  });

  it("signs a desktop in through Google Identity Services when it has loaded", async () => {
    setDevice("desktop", UA.chromeDesktop);
    gis.isGoogleIdentityReady.mockReturnValue(true);
    gis.requestGoogleAccessToken.mockResolvedValue("token-1");
    firebase.signInWithCredential.mockResolvedValue({});
    await signInWithGoogle("profile");
    expect(firebase.GoogleAuthProvider.credential).toHaveBeenCalledWith(null, "token-1");
    expect(firebase.signInWithPopup).not.toHaveBeenCalled();
    expect(eventsNamed("signin_completed")).toEqual([
      { method: "google", flow: "gis", is_new_user: true, trigger_location: "profile" },
    ]);
  });

  it("falls back to the redirect when the GIS popup can't open", async () => {
    setDevice("desktop", UA.chromeDesktop);
    gis.isGoogleIdentityReady.mockReturnValue(true);
    gis.requestGoogleAccessToken.mockRejectedValue(new GoogleIdentityError("popup_failed_to_open", "popup_failed_to_open"));
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(SignInRedirecting);
    expect(firebase.signInWithRedirect).toHaveBeenCalledTimes(1);
  });

  it("uses Firebase's popup on a desktop without GIS, and redirects if the popup is blocked", async () => {
    setDevice("desktop", UA.chromeDesktop);
    firebase.signInWithPopup.mockRejectedValue(new FirebaseError("auth/popup-blocked", ""));
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(SignInRedirecting);
    expect(firebase.signInWithPopup).toHaveBeenCalledTimes(1);
    expect(firebase.signInWithRedirect).toHaveBeenCalledTimes(1);
    expect(eventsNamed("signin_failed")[0]).toMatchObject({
      flow: "popup",
      reason: "auth/popup-blocked",
      fallback: "redirect",
    });
  });

  it("tells the button at once that the page is leaving, and reports a redirect that fails to start", async () => {
    setDevice("phone", UA.chromeAndroid);
    firebase.signInWithRedirect.mockRejectedValue(new FirebaseError("auth/network-request-failed", ""));
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(SignInRedirecting);
    await new Promise((resolve) => setTimeout(resolve));
    expect(store.has("sn_signin_redirect")).toBe(false);
    expect(eventsNamed("signin_failed")[0]).toMatchObject({ flow: "redirect", reason: "auth/network-request-failed" });
  });

  it("doesn't blame a blocker when Firebase refuses the GIS token", async () => {
    setDevice("desktop", UA.chromeDesktop);
    gis.isGoogleIdentityReady.mockReturnValue(true);
    gis.requestGoogleAccessToken.mockResolvedValue("token-1");
    firebase.signInWithCredential.mockRejectedValue(new FirebaseError("auth/internal-error", ""));
    const error = await signInWithGoogle("header").catch((e: unknown) => e);
    expect(signInErrorMessage(error)).toBe("Could not sign in. Please try again.");
  });

  it("reports a closed Google window as cancelled, not failed", async () => {
    setDevice("desktop", UA.chromeDesktop);
    gis.isGoogleIdentityReady.mockReturnValue(true);
    gis.requestGoogleAccessToken.mockRejectedValue(new GoogleIdentityError("dismissed", "popup_closed"));
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(GoogleIdentityError);
    expect(eventsNamed("signin_cancelled")).toEqual([{ trigger_location: "header", flow: "gis", reason: "gis/popup_closed" }]);
    expect(eventsNamed("signin_failed")).toEqual([]);

    trackEvent.mockClear();
    gis.isGoogleIdentityReady.mockReturnValue(false);
    firebase.signInWithPopup.mockRejectedValue(new FirebaseError("auth/popup-closed-by-user", ""));
    await expect(signInWithGoogle("profile")).rejects.toBeInstanceOf(FirebaseError);
    expect(eventsNamed("signin_cancelled")).toEqual([
      { trigger_location: "profile", flow: "popup", reason: "auth/popup-closed-by-user" },
    ]);
    expect(eventsNamed("signin_failed")).toEqual([]);
  });

  it("rethrows any other popup failure with the reason and message reported", async () => {
    setDevice("desktop", UA.chromeDesktop);
    firebase.signInWithPopup.mockRejectedValue(new FirebaseError("auth/internal-error", ""));
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(FirebaseError);
    expect(firebase.signInWithRedirect).not.toHaveBeenCalled();
    expect(eventsNamed("signin_failed")).toEqual([
      { trigger_location: "header", flow: "popup", reason: "auth/internal-error", message: "auth/internal-error" },
    ]);
  });
});

describe("preloadSignIn", () => {
  it("loads GIS on a desktop only", () => {
    setDevice("phone", UA.chromeAndroid);
    preloadSignIn();
    expect(gis.preloadGoogleIdentity).not.toHaveBeenCalled();
    setDevice("desktop", UA.chromeDesktop);
    preloadSignIn();
    expect(gis.preloadGoogleIdentity).toHaveBeenCalledTimes(1);
  });
});

describe("completeRedirectSignIn", () => {
  it("does nothing unless this tab started a redirect", async () => {
    await completeRedirectSignIn();
    expect(firebase.getRedirectResult).not.toHaveBeenCalled();
  });

  it("reports the sign-in once, against the button that started it", async () => {
    store.set("sn_signin_redirect", "daily_challenge_card");
    firebase.getRedirectResult.mockResolvedValue({});
    await completeRedirectSignIn();
    await completeRedirectSignIn();
    expect(firebase.getRedirectResult).toHaveBeenCalledTimes(1);
    expect(eventsNamed("signin_completed")).toEqual([
      { method: "google", flow: "redirect", is_new_user: true, trigger_location: "daily_challenge_card" },
    ]);
  });

  it("reports and rethrows a failed redirect", async () => {
    store.set("sn_signin_redirect", "header");
    firebase.getRedirectResult.mockRejectedValue(new FirebaseError("auth/network-request-failed", ""));
    await expect(completeRedirectSignIn()).rejects.toBeInstanceOf(FirebaseError);
    expect(eventsNamed("signin_failed")[0]).toMatchObject({ flow: "redirect", reason: "auth/network-request-failed" });
  });
});

describe("signOutOfGoogle", () => {
  it("marks the sign-out for other tabs before Firebase signs out, and clears this browser's saved tests after", async () => {
    firebase.signOut.mockImplementation(async () => {
      expect(clearSavedTests).not.toHaveBeenCalled();
      expect(local.has(SIGNED_OUT_KEY)).toBe(true);
    });
    await signOutOfGoogle();
    expect(clearSavedTests).toHaveBeenCalledTimes(1);
    expect(local.has(SIGNED_OUT_KEY)).toBe(true);
    expect(eventsNamed("signed_out")).toHaveLength(1);
  });

  it("keeps everything and takes the mark back when the sign-out fails", async () => {
    firebase.signOut.mockRejectedValue(new FirebaseError("auth/network-request-failed", ""));
    await expect(signOutOfGoogle()).rejects.toBeInstanceOf(FirebaseError);
    expect(clearSavedTests).not.toHaveBeenCalled();
    expect(local.has(SIGNED_OUT_KEY)).toBe(false);
    expect(eventsNamed("signed_out")).toEqual([]);
  });
});

describe("signInErrorMessage", () => {
  it("says nothing when the user closed Google's window, is being redirected or got the browser prompt", () => {
    expect(signInErrorMessage(new FirebaseError("auth/popup-closed-by-user", ""))).toBeNull();
    expect(signInErrorMessage(new FirebaseError("auth/cancelled-popup-request", ""))).toBeNull();
    expect(signInErrorMessage(new GoogleIdentityError("dismissed", "popup_closed"))).toBeNull();
    expect(signInErrorMessage(new SignInRedirecting())).toBeNull();
    expect(signInErrorMessage(new InAppBrowserError("linkedin"))).toBeNull();
  });

  it("names a blocker or a dropped connection, and asks for a retry otherwise", () => {
    expect(signInErrorMessage(new FirebaseError("auth/internal-error", ""))).toMatch(/ad blocker/);
    expect(signInErrorMessage(new FirebaseError("auth/network-request-failed", ""))).toMatch(/connection dropped/);
    expect(signInErrorMessage(new GoogleIdentityError("failed", "unknown"))).toBe("Could not sign in. Please try again.");
    expect(signInErrorMessage(new Error("boom"))).toBe("Could not sign in. Please try again.");
  });
});
