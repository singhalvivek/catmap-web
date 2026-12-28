// signInDialog.test — the dialog closes once someone is signed in (so its opener's flag clears), after a sign-in or the open-in-browser prompt but not after other failures, and holds the page still while open (P018)
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import type { AuthSession } from "../app/cat-prep/lib/authSession";
import type { SignInOutcome } from "../app/cat-prep/lib/useSignInAction";

const h = vi.hoisted(() => ({
  session: null as unknown as AuthSession,
  outcome: { ok: true } as SignInOutcome,
  cleanups: [] as (() => void)[],
}));

// Every effect runs on the call; what it returns is kept, to run as the unmount would.
vi.mock("react", () => ({
  useId: () => "title",
  useEffect: (effect: () => void | (() => void)) => {
    const undo = effect();
    if (undo) h.cleanups.push(undo);
  },
}));
vi.mock("react-dom", () => ({ createPortal: (node: ReactNode) => node }));
vi.mock("../app/cat-prep/lib/authSession", () => ({ useAuthSession: () => h.session }));
vi.mock("../app/cat-prep/lib/useDialog", () => ({ useDialog: () => ({ current: null }) }));
vi.mock("../app/cat-prep/lib/useSignInAction", () => ({
  useSignInAction: () => ({ error: null, signing: false, signIn: async () => h.outcome }),
}));
vi.mock("../app/cat-prep/components/signin/SignInSplit", () => ({ default: () => null }));

import SignInDialog from "../app/cat-prep/components/signin/SignInDialog";
import SignInSplit from "../app/cat-prep/components/signin/SignInSplit";
import { SIGN_IN_PROMPT } from "../app/cat-prep/components/signin/signInScreen";
import { IN_APP_BROWSER, InAppBrowserError } from "../app/cat-prep/lib/inAppBrowser";

const signedOut: AuthSession = { status: "signed_out", user: null, firebaseUser: null, confirmed: true };
const signedIn: AuthSession = {
  status: "signed_in",
  user: { uid: "u1", displayName: null, email: null },
  firebaseUser: null,
  confirmed: false,
};

const root = { style: { overflow: "", paddingRight: "" }, clientWidth: 1000 };

function render(onClose: () => void): ReactElement {
  return SignInDialog({ prompt: SIGN_IN_PROMPT.header, onClose }) as ReactElement;
}

/** The split's onSignIn, found in the rendered tree. */
function signInOf(node: ReactNode): () => Promise<void> {
  const queue: ReactNode[] = [node];
  while (queue.length > 0) {
    const next = queue.shift();
    if (Array.isArray(next)) queue.push(...next);
    else if (next && typeof next === "object" && "props" in next) {
      const element = next as ReactElement<{ children?: ReactNode; onSignIn?: () => Promise<void> }>;
      if (element.type === SignInSplit && element.props.onSignIn) return element.props.onSignIn;
      queue.push(element.props.children);
    }
  }
  throw new Error("no SignInSplit rendered");
}

beforeEach(() => {
  h.session = signedOut;
  h.outcome = { ok: true };
  h.cleanups = [];
  root.style = { overflow: "", paddingRight: "" };
  vi.stubGlobal("document", { documentElement: root, body: {} });
  vi.stubGlobal("window", { innerWidth: 1015 });
});

describe("SignInDialog", () => {
  it("stays open while nobody is signed in", () => {
    const onClose = vi.fn();
    render(onClose);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes once someone is signed in, however they signed in", () => {
    h.session = signedIn;
    const onClose = vi.fn();
    render(onClose);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes after a sign-in and for the open-in-browser prompt", async () => {
    const onClose = vi.fn();
    await signInOf(render(onClose))();
    h.outcome = { ok: false, error: new InAppBrowserError(IN_APP_BROWSER.facebook) };
    await signInOf(render(onClose))();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("stays open after any other failure", async () => {
    h.outcome = { ok: false, error: new Error("network") };
    const onClose = vi.fn();
    await signInOf(render(onClose))();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("holds the page still, padding back the scrollbar, and lets it go on close", () => {
    render(vi.fn());
    expect(root.style).toEqual({ overflow: "hidden", paddingRight: "15px" });
    for (const undo of h.cleanups) undo();
    expect(root.style).toEqual({ overflow: "", paddingRight: "" });
  });
});
