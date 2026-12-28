// useSignInAction — a Sign in button's action, whether it is under way, the message to show when the sign-in fails, and how it ended
"use client";

import { useState } from "react";
import type { SignInLocation } from "@/constants/analyticsEvents";
import { signInErrorMessage, signInWithGoogle } from "./googleSignIn";

/** The error is what signInWithGoogle threw, for a caller that reacts to the kind of failure. */
export type SignInOutcome = { ok: true } | { ok: false; error: unknown };

export type SignInAction = {
  /** Null when there is nothing to say, including after the reader closed Google's window. */
  error: string | null;
  /** True from the click until Google's window closes, so a button can show it is busy. */
  signing: boolean;
  /** Never rejects; most callers ignore the outcome and show `error`. */
  signIn: () => Promise<SignInOutcome>;
};

export function useSignInAction(location: SignInLocation): SignInAction {
  const [error, setError] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);

  const signIn = async (): Promise<SignInOutcome> => {
    setError(null);
    setSigning(true);
    try {
      await signInWithGoogle(location);
      return { ok: true };
    } catch (err) {
      setError(signInErrorMessage(err));
      return { ok: false, error: err };
    } finally {
      setSigning(false);
    }
  };

  return { error, signing, signIn };
}
