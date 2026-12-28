// useSignedInData.test — the kept copy shows for the remembered user, fresh data loads only for Firebase's user, and a late answer is dropped
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";
import type { AuthSession } from "../app/cat-prep/lib/authSession";

const h = vi.hoisted(() => ({
  session: null as unknown as AuthSession,
  setLoaded: vi.fn(),
  cleanups: [] as (() => void)[],
  kept: null as unknown,
  written: [] as unknown[][],
}));

vi.mock("react", () => ({
  useMemo: (factory: () => unknown) => factory(),
  useState: (initial: unknown) => [initial, h.setLoaded],
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) h.cleanups.push(cleanup);
  },
}));
vi.mock("../app/cat-prep/lib/authSession", () => ({ useAuthSession: () => h.session }));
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
  h.cleanups = [];
  h.kept = null;
  h.written = [];
});

describe("useSignedInData", () => {
  it("shows the kept copy for the remembered user without loading before Firebase answers", () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: null, confirmed: false };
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
    h.session = { status: "signed_out", user: null, firebaseUser: null, confirmed: true };
    h.kept = { n: 3 };
    expect(useSignedInData({ cache: USER_CACHE.streak, load: async () => ({ n: 1 }), isValid: isAny }).data).toBeNull();
  });

  it("loads for Firebase's user, keeps the answer and publishes it", async () => {
    const firebaseUser = { uid: "u1" } as User;
    h.session = { status: "signed_in", user: remembered, firebaseUser, confirmed: true };
    const load = vi.fn(async () => ({ n: 5 }));
    useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny });
    expect(load).toHaveBeenCalledWith(firebaseUser);
    await flush();
    expect(h.written).toEqual([[USER_CACHE.streak, "u1", { n: 5 }, undefined]]);
    expect(h.setLoaded).toHaveBeenCalledWith({ uid: "u1", key: "", data: { n: 5 }, failed: false });
  });

  it("drops an answer that arrives after the user changed or signed out", async () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    let resolve: (v: { n: number }) => void = () => {};
    const load = vi.fn(() => new Promise<{ n: number }>((r) => (resolve = r)));
    useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny });
    h.cleanups.forEach((cleanup) => cleanup());
    resolve({ n: 9 });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).not.toHaveBeenCalled();
  });

  it("records a failed load without writing anything", async () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    useSignedInData({ cache: USER_CACHE.streak, load: async () => Promise.reject(new Error("503")), isValid: isAny });
    await flush();
    expect(h.written).toEqual([]);
    expect(h.setLoaded).toHaveBeenCalledWith({ uid: "u1", key: "", data: null, failed: true });
  });

  it("does nothing while disabled", () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: { uid: "u1" } as User, confirmed: true };
    h.kept = { n: 3 };
    const load = vi.fn(async () => ({ n: 4 }));
    expect(useSignedInData({ cache: USER_CACHE.streak, load, isValid: isAny, enabled: false }).data).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });
});
