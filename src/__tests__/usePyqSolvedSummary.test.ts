// usePyqSolvedSummary.test — the PYQ solved figures follow practice progress, so answers pulled after sign-in show without a reload
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";

const h = vi.hoisted(() => ({
  setSummary: vi.fn(),
  authListener: null as null | ((user: User | null) => void),
  progressListener: null as null | (() => void),
  local: {} as Record<string, { answers: Record<number, string> } | null>,
  mock: {} as Record<string, number>,
}));

vi.mock("react", () => ({
  useState: (initial: unknown) => [initial, h.setSummary],
  useEffect: (effect: () => void | (() => void)) => effect(),
}));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: User | null) => void) => {
    h.authListener = cb;
    return () => {};
  },
}));
vi.mock("@/lib/firebase", () => ({ auth: {} }));
vi.mock("../app/cat-prep/lib/authedFetch", () => ({
  authedFetch: async () => ({ ok: true, json: async () => h.mock }),
}));
vi.mock("../app/cat-prep/lib/practiceProgressStore", () => ({
  loadLocalProgress: (slug: string) => h.local[slug] ?? null,
  subscribePracticeProgress: (cb: () => void) => {
    h.progressListener = cb;
    return () => {};
  },
}));

import { usePyqSolvedSummary } from "../app/cat-prep/lib/usePyqSolvedSummary";
import { PYQ_PAPERS } from "../constants/pyqPapers";

const slug = PYQ_PAPERS[0].slug;
const lastSolved = () => h.setSummary.mock.calls.at(-1)?.[0].solved;
const flush = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  h.setSummary.mockReset();
  h.authListener = null;
  h.progressListener = null;
  h.local = {};
  h.mock = {};
});

describe("usePyqSolvedSummary", () => {
  it("recomputes from localStorage when practice progress changes after the first figures", async () => {
    usePyqSolvedSummary();
    h.authListener?.({ uid: "u1" } as User);
    await flush();
    expect(lastSolved()).toBe(0);

    h.local[slug] = { answers: { 1: "A", 2: "B" } };
    h.progressListener?.();
    expect(lastSolved()).toBe(2);
  });

  it("keeps the mock-attempt counts across those recomputations and uses the larger per paper", async () => {
    h.mock = { [slug]: 5 };
    usePyqSolvedSummary();
    h.authListener?.({ uid: "u1" } as User);
    await flush();
    expect(lastSolved()).toBe(5);

    h.local[slug] = { answers: { 1: "A" } };
    h.progressListener?.();
    expect(lastSolved()).toBe(5);
  });

  it("does nothing when disabled", () => {
    usePyqSolvedSummary(false);
    expect(h.authListener).toBeNull();
    expect(h.progressListener).toBeNull();
  });
});
