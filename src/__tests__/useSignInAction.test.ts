// useSignInAction.test — a Sign in button is busy while Google's window is open, says why a failed sign-in failed, and stays quiet when the reader closed the window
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

  it("signs in from its location, busy until Google's window closes", async () => {
    let close: () => void = () => {};
    h.signIn.mockImplementation(() => new Promise<void>((resolve) => (close = resolve)));
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.profile);
    const [setError, setSigning] = h.setters;
    const pending = signIn();
    expect(h.signIn).toHaveBeenCalledWith(SIGN_IN_LOCATION.profile);
    expect(setSigning.mock.calls).toEqual([[true]]);
    close();
    await pending;
    expect(setError.mock.calls).toEqual([[null]]);
    expect(setSigning.mock.calls).toEqual([[true], [false]]);
  });

  it("shows the message for a failed sign-in, and stops being busy", async () => {
    h.signIn.mockRejectedValue(new Error("network"));
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.header);
    const [setError, setSigning] = h.setters;
    await signIn();
    expect(setError.mock.calls).toEqual([[null], ["failed: network"]]);
    expect(setSigning.mock.calls).toEqual([[true], [false]]);
  });

  it("says nothing when the reader closed Google's window", async () => {
    h.signIn.mockRejectedValue("dismissed");
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.header);
    const [setError] = h.setters;
    await signIn();
    expect(setError.mock.calls).toEqual([[null], [null]]);
  });
});
