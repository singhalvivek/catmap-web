// signInSplit.test — the split sign-in reports signin_screen_shown once per showing (strict mode runs effects twice) with its location and surface, and the button reads "Signing in…" while busy
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";

const h = vi.hoisted(() => ({ trackEvent: vi.fn(), ref: { current: false } }));

// Every effect runs on the call, as on the render that shows the screen; the one ref is this
// showing's, so calling twice is strict mode running the effect again on the same mount.
vi.mock("react", () => ({ useEffect: (effect: () => void) => effect(), useRef: () => h.ref }));
vi.mock("next/link", () => ({ default: () => null }));
vi.mock("@/app/components/analytics", () => ({ trackEvent: h.trackEvent }));
vi.mock("../app/cat-prep/components/signin/FeatureSlideshow", () => ({ default: () => null }));

import SignInSplit from "../app/cat-prep/components/signin/SignInSplit";
import { SIGN_IN_PROMPT } from "../app/cat-prep/components/signin/signInScreen";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION, SIGN_IN_SURFACE } from "../constants/analyticsEvents";

type Props = Parameters<typeof SignInSplit>[0];

function render(overrides: Partial<Props> = {}): ReactElement {
  return SignInSplit({
    prompt: SIGN_IN_PROMPT.header,
    surface: SIGN_IN_SURFACE.dialog,
    signing: false,
    onSignIn: () => undefined,
    secondary: null,
    ...overrides,
  });
}

/** Every string in the rendered tree, so a test can read what the screen says. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return "";
}

beforeEach(() => {
  h.trackEvent.mockReset();
  h.ref = { current: false };
});

describe("SignInSplit", () => {
  it("reports the dialog shown, with the button's location", () => {
    render();
    expect(h.trackEvent).toHaveBeenCalledTimes(1);
    expect(h.trackEvent).toHaveBeenCalledWith(ANALYTICS_EVENT.signinScreenShown, {
      trigger_location: SIGN_IN_LOCATION.header,
      surface: SIGN_IN_SURFACE.dialog,
    });
  });

  it("reports once per showing, though strict mode runs the effect twice", () => {
    render();
    render();
    expect(h.trackEvent).toHaveBeenCalledTimes(1);
  });

  it("reports a sign-in page as the page surface", () => {
    render({
      prompt: { location: SIGN_IN_LOCATION.pyqMockGate, title: "Sign in", reason: "Why." },
      surface: SIGN_IN_SURFACE.page,
    });
    expect(h.trackEvent).toHaveBeenCalledWith(ANALYTICS_EVENT.signinScreenShown, {
      trigger_location: SIGN_IN_LOCATION.pyqMockGate,
      surface: SIGN_IN_SURFACE.page,
    });
  });

  it("shows the heading, the reason and the Google button, and the error only when there is one", () => {
    const quiet = textOf(render());
    expect(quiet).toContain(SIGN_IN_PROMPT.header.title);
    expect(quiet).toContain(SIGN_IN_PROMPT.header.reason);
    expect(quiet).toContain("Continue with Google");
    expect(quiet).toContain("By continuing you agree to the");
    expect(textOf(render({ error: "Could not sign in." }))).toContain("Could not sign in.");
  });

  it("says it is signing in while Google's window is open", () => {
    const busy = textOf(render({ signing: true }));
    expect(busy).toContain("Signing in…");
    expect(busy).not.toContain("Continue with Google");
  });
});
