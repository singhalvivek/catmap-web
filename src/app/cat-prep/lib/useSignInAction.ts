// useSignInAction — a Sign in button's action, and the message to show when the sign-in fails
"use client";

import { useState } from "react";
import type { SignInLocation } from "@/constants/analyticsEvents";
import { signInErrorMessage, signInWithGoogle } from "./googleSignIn";

export type SignInAction = {
  /** Null when there is nothing to say, including after the reader closed Google's window. */
  error: string | null;
  signIn: () => Promise<void>;
};

export function useSignInAction(location: SignInLocation): SignInAction {
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setError(null);
    try {
      await signInWithGoogle(location);
    } catch (err) {
      setError(signInErrorMessage(err));
    }
  };

  return { error, signIn };
}
