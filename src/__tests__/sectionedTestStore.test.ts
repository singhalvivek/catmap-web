// sectionedTestStore.test — sign-out clears every saved result and draft (both tests, every account, legacy keys) and nothing else; a draft is saved only for the signed-in account
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyChallengeDraft } from "../app/cat-prep/models/dailyChallenge";

const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    get length() {
      return store.size;
    },
  };
  // Object.keys(localStorage) lists stored keys in a browser; this proxy does the same.
  const g = globalThis as unknown as { localStorage: Storage };
  g.localStorage = new Proxy(storage, {
    ownKeys: () => [...store.keys()],
    getOwnPropertyDescriptor: (_t, k) =>
      typeof k === "string" && store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined,
  }) as unknown as Storage;
  return { store, auth: { currentUser: null as { uid: string } | null } };
});

vi.mock("@/lib/firebase", () => ({ auth: h.auth }));
vi.mock("../app/cat-prep/lib/authedFetch", () => ({ authedFetch: vi.fn() }));

import { clearSavedTests, getDraft, saveDraft } from "../app/cat-prep/lib/sectionedTestStore";
import { SECTIONED_TEST_PREFIX } from "../constants/sectionedTest";
import { SIGNED_IN_USER_KEY, SIGNED_OUT_KEY, USER_CACHE_PREFIX } from "../constants/userCache";
import { THEME_STORAGE_KEY } from "../constants/theme";

const { dailyChallenge: DC, pyqMock: PYQ } = SECTIONED_TEST_PREFIX;
const draft = { testId: "t1" } as DailyChallengeDraft;

beforeEach(() => {
  h.store.clear();
  h.auth.currentUser = null;
});

describe("clearSavedTests", () => {
  it("removes every saved result and draft, for both tests, every account and the legacy keys, and nothing else", () => {
    const savedTests = [
      `${DC}_uidA_result_2026-12-28`,
      `${DC}_uidA_draft_2026-12-28`,
      `${DC}_uidB_result_2026-12-27`,
      `${DC}_uidB_draft_2026-12-27`,
      `${PYQ}_uidA_result_cat-2024-slot-1`,
      `${PYQ}_uidA_draft_cat-2024-slot-1`,
      `${PYQ}_uidC_result_cat_2023_slot_2`,
      `${PYQ}_uidC_draft_cat_2023_slot_2`,
      `${DC}_uid_with_underscores_result_2026-12-28`,
      `${DC}_draft_2026-12-01`,
      `${DC}_result_2026-12-01`,
      `${PYQ}_draft_cat-2022-slot-3`,
      `${PYQ}_result_cat-2022-slot-3`,
    ];
    const others = [
      "sn_practice__qa_arithmetic",
      "sn_keep_answers_dismissed",
      `${USER_CACHE_PREFIX}pyq_mock_counts_uidA`,
      `${USER_CACHE_PREFIX}streak_uidA`,
      SIGNED_IN_USER_KEY,
      SIGNED_OUT_KEY,
      "sn_practice_owner",
      THEME_STORAGE_KEY,
      `${PYQ}_counts_uidA`,
      `${DC}_uidA_settings`,
    ];
    [...savedTests, ...others].forEach((k) => h.store.set(k, "{}"));
    clearSavedTests();
    expect([...h.store.keys()].sort()).toEqual([...others].sort());
  });

  it("does nothing when nothing is saved", () => {
    clearSavedTests();
    expect(h.store.size).toBe(0);
  });
});

describe("saveDraft", () => {
  it("saves for the account Firebase has signed in", () => {
    h.auth.currentUser = { uid: "uidA" };
    saveDraft(DC, "uidA", "2026-12-28", draft);
    expect(getDraft(DC, "uidA", "2026-12-28")).toEqual(draft);
  });

  it("saves nothing once nobody is signed in, or for another account", () => {
    saveDraft(DC, "uidA", "2026-12-28", draft);
    h.auth.currentUser = { uid: "uidB" };
    saveDraft(PYQ, "uidA", "cat-2024-slot-1", draft);
    expect(h.store.size).toBe(0);
  });
});
