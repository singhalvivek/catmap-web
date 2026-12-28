// useSignedInData.test — the kept copy shows for the remembered user, fresh data loads only for Firebase's user, and a late answer is dropped
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";
import type { AuthSession } from "../app/cat-prep/lib/authSession";

const h = vi.hoisted(() => ({
  session: null as unknown as AuthSession,
  /** What Firebase says now, which can run ahead of the session React rendered with. */
  current: null as unknown as AuthSession,
  setLoaded: vi.fn(),
  loaded: null as unknown,
  cleanups: [] as (() => void)[],
  kept: null as unknown,
  written: [] as unknown[][],
}));

vi.mock("react", () => ({
  useMemo: (factory: () => unknown) => factory(),
  // Returns the stored load, so a test can render as React would after setLoaded.
  useState: () => [h.loaded, h.setLoaded],
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) h.cleanups.push(cleanup);
  },
}));
vi.mock("../app/cat-prep/lib/authSession", () => ({
  useAuthSession: () => h.session,
  getAuthSession: () => h.current,
}));
vi.mock("../app/cat-prep/lib/userDataCache", () => ({
  readUserCache: () => h.kept,
  writeUserCache: (...args: unknown[]) => void h.written.push(args),
}));

import { useSignedInData } from "../app/cat-prep/lib/useSignedInData";
import { USER_CACHE } from "../constants/userCache";

const remembered = { uid: "u1", displayName: null, email: null };
const isAny = (v: unknown): v is { n: number } => v !== null;
const flush = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  h.setLoaded.mockReset();
  h.loaded = null;
  h.cleanups = [];
  h.kept = null;
  h.written = [];
});

describe("useSignedInData", () => {
  it("shows the kept copy for the remembered user without loading before Firebase answers", () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: null, confirmed: false };
    h.kept = { n: 3 };
    const load = vi.fn(async () => ({ n: 4 }));
    expect(useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny })).toMatchObject({
      data: { n: 3 },
      fresh: false,
      failed: false,
    });
    expect(load).not.toHaveBeenCalled();
  });

  it("shows nothing for a signed-out reader", () => {
    h.session = h.current = { status: "signed_out", user: null, firebaseUser: null, confirmed: true };
    h.kept = { n: 3 };
    expect(useSignedInData({ cache: USER_CACHE.streak, load: async () => ({ n: 1 }), isValid: isAny }).data).toBeNull();
  });

  it("loads for Firebase's user, keeps the answer and publishes it", async () => {
    const firebaseUser = { uid: "u1" } as User;
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser, confirmed: true };
    const load = vi.fn(async () => ({ n: 5 }));
    useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny });
    expect(load).toHaveBeenCalledWith(firebaseUser);
    await flush();
    expect(h.written).toEqual([[USER_CACHE.streak, "u1", { n: 5 }, undefined]]);
    expect(h.setLoaded).toHaveBeenCalledWith({ uid: "u1", key: "", data: { n: 5 }, failed: false });
  });

  it("drops an answer that arrives after the user changed or signed out", async () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    let resolve: (v: { n: number }) => void = () => {};
    const load = vi.fn(() => new Promise<{ n: number }>((r) => (resolve = r)));
    useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny });
    h.cleanups.forEach((cleanup) => cleanup());
    resolve({ n: 9 });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).not.toHaveBeenCalled();
  });

  it("publishes a load it is told not to keep, without keeping it", async () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    useSignedInData({
      cache: USER_CACHE.streak,
      load: async () => ({ n: 1 }),
      isValid: isAny,
      shouldKeep: () => false,
    });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).toHaveBeenCalledWith({ uid: "u1", key: "", data: { n: 1 }, failed: false });
  });

  it("records a failed load without writing anything", async () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    useSignedInData({ cache: USER_CACHE.streak, load: async () => Promise.reject(new Error("503")), isValid: isAny });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).toHaveBeenCalledWith({ uid: "u1", key: "", data: null, failed: true });
  });

  it("does nothing while disabled", () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    h.kept = { n: 3 };
    const load = vi.fn(async () => ({ n: 4 }));
    expect(useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny, enabled: false }).data).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("replaces the kept copy with fresh data once it is in", () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    h.kept = { n: 3 };
    h.loaded = { uid: "u1", key: "", data: { n: 7 }, failed: false };
    expect(useSignedInData({ cache: USER_CACHE.streak, load: async () => ({ n: 7 }), isValid: isAny })).toMatchObject({
      data: { n: 7 },
      fresh: true,
      failed: false,
    });
  });

  it("never shows one account's load to another", () => {
    h.session = h.current = {
      status: "signed_in",
      user: { uid: "u2", displayName: null, email: null },
      firebaseUser: null,
      confirmed: false,
    };
    h.kept = { n: 2 };
    h.loaded = { uid: "u1", key: "", data: { n: 7 }, failed: false };
    expect(useSignedInData({ cache: USER_CACHE.streak, load: async () => ({ n: 7 }), isValid: isAny })).toMatchObject({
      data: { n: 2 },
      fresh: false,
    });
  });

  it("falls back to the kept copy when the load failed", () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    h.kept = { n: 3 };
    h.loaded = { uid: "u1", key: "", data: null, failed: true };
    expect(useSignedInData({ cache: USER_CACHE.streak, load: async () => ({ n: 7 }), isValid: isAny })).toMatchObject({
      data: { n: 3 },
      fresh: false,
      failed: true,
    });
  });

  it("drops an answer that arrives after Firebase signed out but before React cleaned up", async () => {
    h.session = h.current = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    let resolve: (v: { n: number }) => void = () => {};
    useSignedInData({
      cache: USER_CACHE.streak,
      load: () => new Promise<{ n: number }>((r) => (resolve = r)),
      isValid: isAny,
    });
    h.current = { status: "signed_out", user: null, firebaseUser: null, confirmed: true };
    resolve({ n: 9 });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).not.toHaveBeenCalled();
  });
});
