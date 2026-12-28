// authSession — who is signed in, known before Firebase answers: the user remembered from the last visit, replaced by Firebase's answer; signing out clears every kept figure (P013) and, after an explicit sign-out, every saved test (P015)
"use client";

import { useSyncExternalStore } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { SIGNED_IN_USER_KEY, SIGNED_OUT_KEY } from "@/constants/userCache";
import { clearUserCaches } from "./userDataCache";
import { clearSavedTests } from "./sectionedTestStore";

/** Enough of a user to show them as signed in. Acting as them needs Firebase's `User`. */
export type SessionUser = { uid: string; displayName: string | null; email: string | null };

export type AuthSession = {
  /**
   * "unknown" only while rendering on the server and hydrating, when localStorage cannot be
   * read yet. After that it is never unknown: nobody remembered means signed out, at once.
   */
  status: "unknown" | "signed_out" | "signed_in";
  /** Firebase's user once it has answered; before that, the user remembered from the last visit. */
  user: SessionUser | null;
  /** Firebase's user, once it has answered. Anything that needs a token or writes data uses this. */
  firebaseUser: User | null;
  /** Firebase has answered for this page load. */
  confirmed: boolean;
};

const UNKNOWN: AuthSession = { status: "unknown", user: null, firebaseUser: null, confirmed: false };

/** The remembered user, or null when the stored value is missing or not one. */
export function parseRememberedUser(raw: string | null): SessionUser | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { uid, displayName, email } = value as Record<string, unknown>;
    if (typeof uid !== "string" || uid === "") return null;
    return {
      uid,
      displayName: typeof displayName === "string" ? displayName : null,
      email: typeof email === "string" ? email : null,
    };
  } catch {
    return null;
  }
}

export function toSessionUser(user: User): SessionUser {
  return { uid: user.uid, displayName: user.displayName, email: user.email };
}

function readRemembered(): SessionUser | null {
  try {
    return parseRememberedUser(localStorage.getItem(SIGNED_IN_USER_KEY));
  } catch {
    return null;
  }
}

function remember(user: SessionUser | null): void {
  try {
    if (user) localStorage.setItem(SIGNED_IN_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(SIGNED_IN_USER_KEY);
  } catch {
    // storage unavailable: the next visit waits for Firebase, as it did before
  }
}

// The tab that signed out has cleared already; this catches a test another tab saved meanwhile.
function settleSignOut(user: SessionUser | null): void {
  try {
    if (user) localStorage.removeItem(SIGNED_OUT_KEY);
    else if (localStorage.getItem(SIGNED_OUT_KEY) !== null) clearSavedTests();
  } catch {
    // storage unavailable: nothing was saved
  }
}

function sessionFor(user: SessionUser | null, firebaseUser: User | null, confirmed: boolean): AuthSession {
  return { status: user ? "signed_in" : "signed_out", user, firebaseUser, confirmed };
}

// One object per change, so useSyncExternalStore sees a stable snapshot between changes.
let session: AuthSession = UNKNOWN;
const listeners = new Set<() => void>();

// Module scope, like the GA4 listener in firebase.ts: one Firebase subscription per page load.
if (typeof window !== "undefined") {
  session = sessionFor(readRemembered(), null, false);
  onAuthStateChanged(auth, (firebaseUser) => {
    const user = firebaseUser ? toSessionUser(firebaseUser) : null;
    remember(user);
    // Signed out: the next person on this browser sees none of this user's kept figures.
    if (!user) clearUserCaches();
    settleSignOut(user);
    session = sessionFor(user, firebaseUser, true);
    listeners.forEach((listener) => listener());
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAuthSession(): AuthSession {
  return session;
}

/** Firebase's user, waiting for its answer first: for an action taken before it had answered. */
export async function confirmedUser(): Promise<User | null> {
  await auth.authStateReady();
  return auth.currentUser;
}

const serverSession = () => UNKNOWN;

/**
 * The server snapshot is "unknown", so prerendered HTML never holds a user and hydration never
 * mismatches; the remembered user arrives in the render straight after hydration.
 */
export function useAuthSession(): AuthSession {
  return useSyncExternalStore(subscribe, getAuthSession, serverSession);
}
