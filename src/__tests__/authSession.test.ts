// authSession.test — the remembered user shows before Firebase answers, Firebase's answer replaces it, signing out forgets it and every kept figure, and an explicit sign-out's mark clears saved tests in every tab
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";

const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { window: unknown; localStorage: Storage };
  g.window = globalThis;
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  };
  return {
    store,
    authListener: null as null | ((user: User | null) => void),
    subscribe: null as null | ((listener: () => void) => () => void),
    serverSnapshot: null as null | (() => unknown),
  };
});

// Captures what useAuthSession hands React, so the subscription and server snapshot can be checked.
vi.mock("react", () => ({
  useSyncExternalStore: (subscribe: (l: () => void) => () => void, get: () => unknown, server: () => unknown) => {
    h.subscribe = subscribe;
    h.serverSnapshot = server;
    return get();
  },
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: User | null) => void) => {
    h.authListener = cb;
    return () => {};
  },
}));
const firebaseAuth = vi.hoisted(() => ({ currentUser: null as unknown, authStateReady: vi.fn(async () => {}) }));
vi.mock("@/lib/firebase", () => ({ auth: firebaseAuth }));
const clearUserCaches = vi.hoisted(() => vi.fn());
vi.mock("../app/cat-prep/lib/userDataCache", () => ({ clearUserCaches }));
const clearSavedTests = vi.hoisted(() => vi.fn());
vi.mock("../app/cat-prep/lib/sectionedTestStore", () => ({ clearSavedTests }));

import { SIGNED_IN_USER_KEY, SIGNED_OUT_KEY } from "../constants/userCache";
import type { SessionUser } from "../app/cat-prep/lib/authSession";

type SessionModule = typeof import("../app/cat-prep/lib/authSession");

async function loadSession(): Promise<SessionModule> {
  vi.resetModules();
  return import("../app/cat-prep/lib/authSession");
}

const asha: SessionUser = { uid: "u1", displayName: "Asha", email: "asha@example.com" };
const firebaseUser = (u: SessionUser) => u as unknown as User;

beforeEach(() => {
  h.store.clear();
  h.authListener = null;
  clearUserCaches.mockReset();
  clearSavedTests.mockReset();
});

describe("parseRememberedUser", () => {
  it("reads a stored user", async () => {
    const { parseRememberedUser } = await loadSession();
    expect(parseRememberedUser(JSON.stringify(asha))).toEqual(asha);
  });

  it("rejects anything that is not a user with a uid", async () => {
    const { parseRememberedUser } = await loadSession();
    expect(parseRememberedUser(null)).toBeNull();
    expect(parseRememberedUser("not json")).toBeNull();
    expect(parseRememberedUser("null")).toBeNull();
    expect(parseRememberedUser(JSON.stringify({ uid: "" }))).toBeNull();
    expect(parseRememberedUser(JSON.stringify({ displayName: "x" }))).toBeNull();
  });

  it("keeps a user whose name or email is missing", async () => {
    const { parseRememberedUser } = await loadSession();
    expect(parseRememberedUser(JSON.stringify({ uid: "u2", displayName: 7 }))).toEqual({
      uid: "u2",
      displayName: null,
      email: null,
    });
  });
});

describe("the session before and after Firebase answers", () => {
  it("starts signed in as the remembered user, unconfirmed and without a Firebase user", async () => {
    h.store.set(SIGNED_IN_USER_KEY, JSON.stringify(asha));
    const { getAuthSession } = await loadSession();
    expect(getAuthSession()).toEqual({ status: "signed_in", user: asha, firebaseUser: null, confirmed: false });
  });

  it("starts signed out when nobody is remembered, without waiting for Firebase", async () => {
    const { getAuthSession } = await loadSession();
    expect(getAuthSession()).toMatchObject({ status: "signed_out", user: null, confirmed: false });
  });

  it("takes Firebase's user and remembers it", async () => {
    const { getAuthSession } = await loadSession();
    h.authListener?.(firebaseUser(asha));
    expect(getAuthSession()).toMatchObject({ status: "signed_in", user: asha, confirmed: true });
    expect(getAuthSession().firebaseUser).toBe(firebaseUser(asha));
    expect(JSON.parse(h.store.get(SIGNED_IN_USER_KEY) ?? "null")).toEqual(asha);
  });

  it("replaces a remembered user with a different one from Firebase", async () => {
    h.store.set(SIGNED_IN_USER_KEY, JSON.stringify(asha));
    const { getAuthSession } = await loadSession();
    const ravi: SessionUser = { uid: "u9", displayName: "Ravi", email: null };
    h.authListener?.(firebaseUser(ravi));
    expect(getAuthSession().user?.uid).toBe("u9");
    expect(JSON.parse(h.store.get(SIGNED_IN_USER_KEY) ?? "null").uid).toBe("u9");
  });

  it("forgets the remembered user when Firebase says nobody is signed in", async () => {
    h.store.set(SIGNED_IN_USER_KEY, JSON.stringify(asha));
    const { getAuthSession } = await loadSession();
    h.authListener?.(null);
    expect(getAuthSession()).toEqual({ status: "signed_out", user: null, firebaseUser: null, confirmed: true });
    expect(h.store.has(SIGNED_IN_USER_KEY)).toBe(false);
    expect(clearUserCaches).toHaveBeenCalledTimes(1);
  });

  it("keeps the cached figures while someone is signed in", async () => {
    await loadSession();
    h.authListener?.(firebaseUser(asha));
    expect(clearUserCaches).not.toHaveBeenCalled();
  });

  it("tells subscribers when Firebase answers, until they unsubscribe", async () => {
    const { useAuthSession } = await loadSession();
    useAuthSession();
    const listener = vi.fn();
    const unsubscribe = h.subscribe?.(listener);
    h.authListener?.(firebaseUser(asha));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe?.();
    h.authListener?.(null);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("gives React an unknown session for server rendering and hydration", async () => {
    h.store.set(SIGNED_IN_USER_KEY, JSON.stringify(asha));
    const { useAuthSession } = await loadSession();
    expect(useAuthSession().user).toEqual(asha);
    expect(h.serverSnapshot?.()).toEqual({ status: "unknown", user: null, firebaseUser: null, confirmed: false });
  });

  it("keeps one snapshot object between changes", async () => {
    const { getAuthSession } = await loadSession();
    expect(getAuthSession()).toBe(getAuthSession());
    const before = getAuthSession();
    h.authListener?.(firebaseUser(asha));
    expect(getAuthSession()).not.toBe(before);
  });
});

describe("saved tests after a sign-out", () => {
  it("clears them when Firebase says nobody is signed in after an explicit sign-out", async () => {
    h.store.set(SIGNED_OUT_KEY, "1");
    await loadSession();
    h.authListener?.(null);
    expect(clearSavedTests).toHaveBeenCalledTimes(1);
  });

  it("keeps them when the session merely expired", async () => {
    await loadSession();
    h.authListener?.(null);
    expect(clearSavedTests).not.toHaveBeenCalled();
  });

  it("forgets the sign-out once someone signs in", async () => {
    h.store.set(SIGNED_OUT_KEY, "1");
    await loadSession();
    h.authListener?.(firebaseUser(asha));
    expect(h.store.has(SIGNED_OUT_KEY)).toBe(false);
    expect(clearSavedTests).not.toHaveBeenCalled();
  });
});

describe("confirmedUser", () => {
  it("waits for Firebase's answer, then returns its user", async () => {
    const { confirmedUser } = await loadSession();
    firebaseAuth.currentUser = firebaseUser(asha);
    expect(await confirmedUser()).toBe(firebaseAuth.currentUser);
    expect(firebaseAuth.authStateReady).toHaveBeenCalled();
    firebaseAuth.currentUser = null;
    expect(await confirmedUser()).toBeNull();
  });
});
