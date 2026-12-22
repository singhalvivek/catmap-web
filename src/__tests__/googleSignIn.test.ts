// googleSignIn.test — in an app's own browser sign-in stops before Google and opens the prompt; each failure maps to the message a button shows
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const firebase = vi.hoisted(() => ({
  signInWithPopup: vi.fn(),
  getAdditionalUserInfo: vi.fn(() => ({ isNewUser: false })),
  signOut: vi.fn(),
}));
const trackEvent = vi.hoisted(() => vi.fn());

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

const { FirebaseError } = await import("firebase/app");
const { signInWithGoogle, signInErrorMessage } = await import("../app/cat-prep/lib/googleSignIn");
const { InAppBrowserError, closeInBrowserPrompt } = await import("../app/cat-prep/lib/inAppBrowser");

const INSTAGRAM_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.4.20.95";
const CHROME_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function setUserAgent(userAgent: string) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints: 0 });
}

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  firebase.signInWithPopup.mockReset();
  trackEvent.mockReset();
  closeInBrowserPrompt();
});

describe("signInWithGoogle", () => {
  it("never reaches Google inside an app's own browser, and reports why", async () => {
    setUserAgent(INSTAGRAM_IOS);
    await expect(signInWithGoogle("header")).rejects.toBeInstanceOf(InAppBrowserError);
    expect(firebase.signInWithPopup).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith("signin_failed", {
      trigger_location: "header",
      reason: "in_app:instagram",
    });
  });

  it("uses the popup in a normal browser", async () => {
    setUserAgent(CHROME_DESKTOP);
    firebase.signInWithPopup.mockResolvedValue({});
    await signInWithGoogle("profile");
    expect(firebase.signInWithPopup).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith("signin_completed", {
      method: "google",
      is_new_user: false,
      trigger_location: "profile",
    });
  });
});

describe("signInErrorMessage", () => {
  it("says nothing when the user closed Google's window or was sent to the browser prompt", () => {
    expect(signInErrorMessage(new FirebaseError("auth/popup-closed-by-user", ""))).toBeNull();
    expect(signInErrorMessage(new FirebaseError("auth/cancelled-popup-request", ""))).toBeNull();
    expect(signInErrorMessage(new InAppBrowserError("linkedin"))).toBeNull();
  });

  it("asks for a retry on any other failure", () => {
    expect(signInErrorMessage(new FirebaseError("auth/internal-error", ""))).toBe(
      "Could not sign in. Please try again."
    );
    expect(signInErrorMessage(new Error("boom"))).toBe("Could not sign in. Please try again.");
  });
});
