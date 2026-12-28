// usePyqSolvedSummary.test — the PYQ solved figures follow practice progress, so answers pulled after sign-in show without a reload, and use the kept or fresh mock counts
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  setSummary: vi.fn(),
  progressListener: null as null | (() => void),
  local: {} as Record<string, { answers: Record<number, string> } | null>,
  mockCounts: null as Record<string, number> | null,
  signedInOptions: null as null | { enabled?: boolean },
  response: new Response("{}"),
}));

vi.mock("react", () => ({
  useState: (initial: unknown) => [initial, h.setSummary],
  useEffect: (effect: () => void | (() => void)) => effect(),
}));
vi.mock("../app/cat-prep/lib/useSignedInData", () => ({
  useSignedInData: (options: { enabled?: boolean }) => {
    h.signedInOptions = options;
    return { data: h.mockCounts };
  },
}));
vi.mock("../app/cat-prep/lib/authedFetch", () => ({ authedFetch: async () => h.response }));
vi.mock("../app/cat-prep/lib/practiceProgressStore", () => ({
  loadLocalProgress: (slug: string) => h.local[slug] ?? null,
  subscribePracticeProgress: (cb: () => void) => {
    h.progressListener = cb;
    return () => {};
  },
}));

import { isMockCounts, loadMockCounts, usePyqSolvedSummary } from "../app/cat-prep/lib/usePyqSolvedSummary";
import { PYQ_PAPERS } from "../constants/pyqPapers";

const slug = PYQ_PAPERS[0].slug;
const lastSolved = () => h.setSummary.mock.calls.at(-1)?.[0].solved;

beforeEach(() => {
  h.setSummary.mockReset();
  h.progressListener = null;
  h.local = {};
  h.mockCounts = null;
  h.signedInOptions = null;
});

describe("usePyqSolvedSummary", () => {
  it("publishes the browse count at once, then recomputes when practice progress changes", () => {
    usePyqSolvedSummary();
    expect(lastSolved()).toBe(0);

    h.local[slug] = { answers: { 1: "A", 2: "B" } };
    h.progressListener?.();
    expect(lastSolved()).toBe(2);
  });

  it("keeps the mock-attempt counts across those recomputations and uses the larger per paper", () => {
    h.mockCounts = { [slug]: 5 };
    usePyqSolvedSummary();
    expect(lastSolved()).toBe(5);

    h.local[slug] = { answers: { 1: "A" } };
    h.progressListener?.();
    expect(lastSolved()).toBe(5);
  });

  it("falls back to the browse count when there are no mock counts", () => {
    h.local[slug] = { answers: { 1: "A", 2: "B", 3: "C" } };
    usePyqSolvedSummary();
    expect(lastSolved()).toBe(3);
  });

  it("does nothing when disabled", () => {
    usePyqSolvedSummary(false);
    expect(h.signedInOptions?.enabled).toBe(false);
    expect(h.progressListener).toBeNull();
    expect(h.setSummary).not.toHaveBeenCalled();
  });
});

describe("mock counts", () => {
  it("accepts a map of paper to count and nothing else", () => {
    expect(isMockCounts({ a: 3, b: 0 })).toBe(true);
    expect(isMockCounts({})).toBe(true);
    expect(isMockCounts([3])).toBe(false);
    expect(isMockCounts({ a: "3" })).toBe(false);
    expect(isMockCounts(null)).toBe(false);
  });

  it("loads the counts, and throws on a failed response so the kept copy stays", async () => {
    h.response = new Response(JSON.stringify({ [slug]: 4 }), { status: 200 });
    expect(await loadMockCounts()).toEqual({ [slug]: 4 });
    h.response = new Response("{}", { status: 500 });
    await expect(loadMockCounts()).rejects.toThrow("500");
  });
});
