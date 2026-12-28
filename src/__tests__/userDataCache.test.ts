// userDataCache.test — kept data is per user and per version, a stale section can be forgotten, and sign-out clears it all
import { beforeEach, describe, expect, it, vi } from "vitest";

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
  return { store };
});

import {
  clearUserCaches,
  forgetUserCache,
  readUserCache,
  writeUserCache,
} from "../app/cat-prep/lib/userDataCache";
import { SIGNED_IN_USER_KEY, USER_CACHE, USER_CACHE_PREFIX } from "../constants/userCache";

const isCount = (v: unknown): v is { n: number } =>
  typeof v === "object" && v !== null && typeof (v as { n?: unknown }).n === "number";

beforeEach(() => h.store.clear());

describe("userDataCache", () => {
  it("returns what was written, for that user only", () => {
    writeUserCache(USER_CACHE.streak, "u1", { n: 3 });
    expect(readUserCache(USER_CACHE.streak, "u1", isCount)).toEqual({ n: 3 });
    expect(readUserCache(USER_CACHE.streak, "u2", isCount)).toBeNull();
  });

  it("keeps entries apart by key", () => {
    writeUserCache(USER_CACHE.streak, "u1", { n: 1 }, "a");
    writeUserCache(USER_CACHE.streak, "u1", { n: 2 }, "b");
    expect(readUserCache(USER_CACHE.streak, "u1", isCount, "a")).toEqual({ n: 1 });
    expect(readUserCache(USER_CACHE.streak, "u1", isCount, "b")).toEqual({ n: 2 });
  });

  it("ignores an entry from another version, a wrong shape, or broken JSON", () => {
    const key = `${USER_CACHE_PREFIX}${USER_CACHE.streak}_u1`;
    h.store.set(key, JSON.stringify({ v: 0, data: { n: 1 } }));
    expect(readUserCache(USER_CACHE.streak, "u1", isCount)).toBeNull();
    writeUserCache(USER_CACHE.streak, "u1", { n: "three" });
    expect(readUserCache(USER_CACHE.streak, "u1", isCount)).toBeNull();
    h.store.set(key, "{not json");
    expect(readUserCache(USER_CACHE.streak, "u1", isCount)).toBeNull();
  });

  it("forgets one section for one user, every key of it", () => {
    writeUserCache(USER_CACHE.streak, "u1", { n: 1 });
    writeUserCache(USER_CACHE.streak, "u1", { n: 2 }, "a");
    writeUserCache(USER_CACHE.streak, "u2", { n: 3 });
    forgetUserCache(USER_CACHE.streak, "u1");
    expect(readUserCache(USER_CACHE.streak, "u1", isCount)).toBeNull();
    expect(readUserCache(USER_CACHE.streak, "u1", isCount, "a")).toBeNull();
    expect(readUserCache(USER_CACHE.streak, "u2", isCount)).toEqual({ n: 3 });
  });

  it("clears every cache and nothing else", () => {
    writeUserCache(USER_CACHE.streak, "u1", { n: 1 });
    writeUserCache(USER_CACHE.streak, "u2", { n: 2 }, "a");
    h.store.set(SIGNED_IN_USER_KEY, "{}");
    h.store.set("dc_u1_draft_2026-12-28", "{}");
    clearUserCaches();
    expect([...h.store.keys()].sort()).toEqual(["dc_u1_draft_2026-12-28", SIGNED_IN_USER_KEY].sort());
  });
});
