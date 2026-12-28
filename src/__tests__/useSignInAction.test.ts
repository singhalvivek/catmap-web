// useSignInAction.test — a Sign in button is busy while Google's window is open, and says why a failed sign-in failed
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  states: [] as unknown[],
  setters: [] as ReturnType<typeof vi.fn>[],
  signIn: vi.fn(async () => {}),
}));

// Each useState call gets its own recorded setter, in call order: error first, then signing.
vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const setter = vi.fn();
    h.states.push(initial);
    h.setters.push(setter);
    return [initial, setter];
  },
}));
vi.mock("../app/cat-prep/lib/googleSignIn", () => ({
  signInWithGoogle: (...args: unknown[]) => h.signIn(...(args as [])),
  signInErrorMessage: (err: unknown) => (err instanceof Error ? `failed: ${err.message}` : null),
}));

import { useSignInAction } from "../app/cat-prep/lib/useSignInAction";
import { SIGN_IN_LOCATION } from "../constants/analyticsEvents";

beforeEach(() => {
  h.states = [];
  h.setters = [];
  h.signIn.mockReset();
});

describe("useSignInAction", () => {
  it("starts idle with nothing to say", () => {
    expect(useSignInAction(SIGN_IN_LOCATION.profile)).toMatchObject({ error: null, signing: false });
  });

  it("signs in from its location, busy until Google's window closes", async () => {
    h.signIn.mockResolvedValue(undefined);
    const { signIn } = useSignInAction(SIGN_IN_LOCATION.profile);
    const [setError, setSigning] = h.setters;
    await signIn();
    expect(h.signIn).toHaveBeenCalledWith(SIGN_IN_LOCATION.profile);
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
});
