// authSession.test — the remembered user shows before Firebase answers, Firebase's answer replaces it, and signing out forgets it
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
  return { store, authListener: null as null | ((user: User | null) => void) };
});

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: User | null) => void) => {
    h.authListener = cb;
    return () => {};
  },
}));
vi.mock("@/lib/firebase", () => ({ auth: {} }));

import { SIGNED_IN_USER_KEY } from "../constants/userCache";

type SessionModule = typeof import("../app/cat-prep/lib/authSession");

async function loadSession(): Promise<SessionModule> {
  vi.resetModules();
  return import("../app/cat-prep/lib/authSession");
}

const asha = { uid: "u1", displayName: "Asha", email: "asha@example.com" };
const firebaseUser = (u: typeof asha) => u as unknown as User;

beforeEach(() => {
  h.store.clear();
  h.authListener = null;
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
    const ravi = { uid: "u9", displayName: "Ravi", email: null as unknown as string };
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
  });

  it("keeps one snapshot object between changes", async () => {
    const { getAuthSession } = await loadSession();
    expect(getAuthSession()).toBe(getAuthSession());
    const before = getAuthSession();
    h.authListener?.(firebaseUser(asha));
    expect(getAuthSession()).not.toBe(before);
  });
});
