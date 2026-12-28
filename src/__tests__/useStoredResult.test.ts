// useStoredResult.test — this device's result shows at once; the server is asked only after Firebase answers and only when nothing is local
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession } from "../app/cat-prep/lib/authSession";
import type { DailyChallengeResult } from "../app/cat-prep/models/dailyChallenge";
import type { ResultStore } from "../app/cat-prep/lib/sectionedTestStore";

const h = vi.hoisted(() => ({
  session: null as unknown as AuthSession,
  setRemote: vi.fn(),
  remote: null as unknown,
}));

vi.mock("react", () => ({
  useMemo: (factory: () => unknown) => factory(),
  // Returns the stored remote answer, so a test can render as React would after setRemote.
  useState: () => [h.remote, h.setRemote],
  useEffect: (effect: () => void | (() => void)) => effect(),
}));
vi.mock("../app/cat-prep/lib/authSession", () => ({ useAuthSession: () => h.session }));

import { useStoredResult } from "../app/cat-prep/lib/useStoredResult";

const result = { score: 9 } as unknown as DailyChallengeResult;
const remembered = { uid: "u1", displayName: null, email: null };

function storeWith(local: DailyChallengeResult | null) {
  return {
    readLocal: vi.fn(() => local),
    fetch: vi.fn(async () => result),
  } satisfies ResultStore;
}

beforeEach(() => {
  h.setRemote.mockReset();
  h.remote = null;
});

const confirmed = (uid: string): AuthSession => ({
  status: "signed_in",
  user: { uid, displayName: null, email: null },
  firebaseUser: { uid } as AuthSession["firebaseUser"],
  confirmed: true,
});

describe("useStoredResult", () => {
  it("is not settled while hydrating, and reads nothing", () => {
    h.session = { status: "unknown", user: null, firebaseUser: null, confirmed: false };
    const store = storeWith(result);
    expect(useStoredResult(store, "2026-12-28")).toMatchObject({ result: null, settled: false });
    expect(store.readLocal).not.toHaveBeenCalled();
  });

  it("is settled with no result for a signed-out reader", () => {
    h.session = { status: "signed_out", user: null, firebaseUser: null, confirmed: false };
    expect(useStoredResult(storeWith(null), "2026-12-28")).toMatchObject({ result: null, settled: true });
  });

  it("shows this device's result for the remembered user before Firebase answers", () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: null, confirmed: false };
    const store = storeWith(result);
    expect(useStoredResult(store, "2026-12-28")).toMatchObject({ result, settled: true });
    expect(store.readLocal).toHaveBeenCalledWith("u1", "2026-12-28");
    expect(store.fetch).not.toHaveBeenCalled();
  });

  it("does not ask the server before Firebase answers", () => {
    h.session = { status: "signed_in", user: remembered, firebaseUser: null, confirmed: false };
    const store = storeWith(null);
    expect(useStoredResult(store, "2026-12-28")).toMatchObject({ result: null, settled: false });
    expect(store.fetch).not.toHaveBeenCalled();
  });

  it("asks the server for Firebase's user once it has answered, when nothing is local", async () => {
    h.session = {
      status: "signed_in",
      user: remembered,
      firebaseUser: { uid: "u1" } as AuthSession["firebaseUser"],
      confirmed: true,
    };
    const store = storeWith(null);
    useStoredResult(store, "2026-12-28");
    expect(store.fetch).toHaveBeenCalledWith("u1", "2026-12-28");
    await new Promise((resolve) => setTimeout(resolve));
    expect(h.setRemote).toHaveBeenCalledWith({ uid: "u1", id: "2026-12-28", result });
  });

  it("shows the server's answer once it is in, and settles even when it is no result", () => {
    h.session = confirmed("u1");
    h.remote = { uid: "u1", id: "2026-12-28", result };
    expect(useStoredResult(storeWith(null), "2026-12-28")).toMatchObject({ result, settled: true });
    h.remote = { uid: "u1", id: "2026-12-28", result: null };
    expect(useStoredResult(storeWith(null), "2026-12-28")).toMatchObject({ result: null, settled: true });
  });

  it("ignores an answer for another account or another test", () => {
    h.session = confirmed("u2");
    h.remote = { uid: "u1", id: "2026-12-28", result };
    expect(useStoredResult(storeWith(null), "2026-12-28")).toMatchObject({ result: null, settled: false });
    h.session = confirmed("u1");
    h.remote = { uid: "u1", id: "2026-12-27", result };
    expect(useStoredResult(storeWith(null), "2026-12-28")).toMatchObject({ result: null, settled: false });
  });

  it("settles as no result when the lookup fails", async () => {
    h.session = confirmed("u1");
    const store = { readLocal: () => null, fetch: async () => Promise.reject(new Error("offline")) };
    useStoredResult(store, "2026-12-28");
    await new Promise((resolve) => setTimeout(resolve));
    expect(h.setRemote).toHaveBeenCalledWith({ uid: "u1", id: "2026-12-28", result: null });
  });

  it("waits for the test id before reading anything", () => {
    h.session = confirmed("u1");
    const store = storeWith(result);
    expect(useStoredResult(store, null)).toMatchObject({ result: null, settled: false });
    expect(store.readLocal).not.toHaveBeenCalled();
  });
});
