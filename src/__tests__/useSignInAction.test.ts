// useSignInAction.test — a Sign in button is busy while Google's window is open, says why a failed sign-in failed, stays quiet when the reader closed the window, and reports how it ended
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  setters: [] as ReturnType<typeof vi.fn>[],
  signIn: vi.fn<(location: unknown) => Promise<void>>(async () => {}),
}));

// Each useState call gets its own recorded setter, in call order: error first, then signing.
vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const setter = vi.fn();
    h.setters.push(setter);
    return [initial, setter];
  },
}));
vi.mock("../app/cat-prep/lib/googleSignIn", () => ({
  signInWithGoogle: (location: unknown) => h.signIn(location),
  signInErrorMessage: (err: unknown) => (err instanceof Error ? `failed: ${err.message}` : null),
}));

import { useSignInAction } from "../app/cat-prep/lib/useSignInAction";
import { SIGN_IN_LOCATION } from "../constants/analyticsEvents";

beforeEach(() => {
  h.setters = [];
  h.signIn.mockReset();
});

describe("useSignInAction", () => {
  it("starts idle with nothing to say", () => {
    expect(useSignInAction(SIGN_IN_LOCATION.profile)).toMatchObject({ error: null, signing: false });
  });

  it("signs in from its location, busy until Google's window closes, and reports success", async () => {
    let close: () => void = () => {};
    h.signIn.mockImplementation(() => new Promise<void>((resolve) => (close = resolve)));
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.profile);
    const [setError, setSigning] = h.setters;
    const pending = signIn();
    expect(h.signIn).toHaveBeenCalledWith(SIGN_IN_LOCATION.profile);
    expect(setSigning.mock.calls).toEqual([[true]]);
    close();
    expect(await pending).toEqual({ ok: true });
    expect(setError.mock.calls).toEqual([[null]]);
    expect(setSigning.mock.calls).toEqual([[true], [false]]);
  });

  it("shows the message for a failed sign-in, stops being busy, and hands back the error", async () => {
    const failure = new Error("network");
    h.signIn.mockRejectedValue(failure);
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.header);
    const [setError, setSigning] = h.setters;
    expect(await signIn()).toEqual({ ok: false, error: failure });
    expect(setError.mock.calls).toEqual([[null], ["failed: network"]]);
    expect(setSigning.mock.calls).toEqual([[true], [false]]);
  });

  it("says nothing when the reader closed Google's window, but still reports the failure", async () => {
    h.signIn.mockRejectedValue("dismissed");
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.header);
    const [setError] = h.setters;
    expect(await signIn()).toEqual({ ok: false, error: "dismissed" });
    expect(setError.mock.calls).toEqual([[null], [null]]);
  });
});
