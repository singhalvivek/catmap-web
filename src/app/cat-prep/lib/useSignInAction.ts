// useSignInAction — a Sign in button's action, whether it is under way, and the message to show when the sign-in fails
"use client";

import { useState } from "react";
import type { SignInLocation } from "@/constants/analyticsEvents";
import { signInErrorMessage, signInWithGoogle } from "./googleSignIn";

export type SignInAction = {
  /** Null when there is nothing to say, including after the reader closed Google's window. */
  error: string | null;
  /** True from the click until Google's window closes, so a button can show it is busy. */
  signing: boolean;
  signIn: () => Promise<void>;
};

export function useSignInAction(location: SignInLocation): SignInAction {
  const [error, setError] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);

  const signIn = async () => {
    setError(null);
    setSigning(true);
    try {
      await signInWithGoogle(location);
    } catch (err) {
      setError(signInErrorMessage(err));
    } finally {
      setSigning(false);
    }
  };

  return { error, signing, signIn };
}
