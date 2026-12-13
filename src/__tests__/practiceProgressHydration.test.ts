// practiceProgressHydration.test — pulling an account's saved practice answers into localStorage: fills gaps, never overwrites or deletes, notifies once
import { beforeEach, describe, expect, it, vi } from "vitest";

const firestore = vi.hoisted(() => ({ docs: [] as { id: string; data: () => unknown }[], fail: false }));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(),
  getDocs: vi.fn(async () => {
    if (firestore.fail) throw new Error("permission-denied");
    return { forEach: (fn: (d: { id: string; data: () => unknown }) => void) => firestore.docs.forEach(fn) };
  }),
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));

import {
  EMPTY_PROGRESS,
  PROGRESS_PREFIX,
  hydrateLocalFromFirestore,
  loadLocalProgress,
  mergeProgress,
  subscribePracticeProgress,
} from "../app/cat-prep/lib/practiceProgressStore";

const storage = new Map<string, string>();
const remoteDoc = (id: string, answers: Record<string, string>, correctAnswers: Record<string, string> = {}) => ({
  id,
  data: () => ({ answers, correctAnswers }),
});

beforeEach(() => {
  storage.clear();
  firestore.docs = [];
  firestore.fail = false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
  });
});

describe("mergeProgress", () => {
  it("lets incoming answers win and drops nothing", () => {
    const merged = mergeProgress(
      { answers: { 1: "A", 2: "B" }, correctAnswers: { 1: "C" } },
      { answers: { 2: "D", 3: "A" }, correctAnswers: {} },
    );
    expect(merged).toEqual({ answers: { 1: "A", 2: "D", 3: "A" }, correctAnswers: { 1: "C" } });
  });
});

describe("hydrateLocalFromFirestore", () => {
  it("fills an empty device from the account's saved chapters", async () => {
    firestore.docs = [remoteDoc("quant-arithmetics-averages", { 1: "A" }, { 1: "C" }), remoteDoc("varc-rc-3", { 1: "B" })];
    expect(await hydrateLocalFromFirestore("u1")).toBe(2);
    expect(loadLocalProgress("quant-arithmetics-averages")).toEqual({ answers: { 1: "A" }, correctAnswers: { 1: "C" } });
    expect(loadLocalProgress("varc-rc-3")).toEqual({ answers: { 1: "B" }, correctAnswers: {} });
  });

  it("keeps an answer already on this device and adds only what is missing", async () => {
    storage.set(PROGRESS_PREFIX + "dilr-a-1", JSON.stringify({ answers: { 1: "LOCAL" }, correctAnswers: {} }));
    firestore.docs = [remoteDoc("dilr-a-1", { 1: "REMOTE", 2: "B" }, { 2: "B" })];
    expect(await hydrateLocalFromFirestore("u1")).toBe(1);
    expect(loadLocalProgress("dilr-a-1")).toEqual({ answers: { 1: "LOCAL", 2: "B" }, correctAnswers: { 2: "B" } });
  });

  it("writes nothing and tells nobody when this device already has everything", async () => {
    storage.set(PROGRESS_PREFIX + "x", JSON.stringify({ answers: { 1: "A" }, correctAnswers: {} }));
    const before = storage.get(PROGRESS_PREFIX + "x");
    const listener = vi.fn();
    subscribePracticeProgress(listener);
    firestore.docs = [remoteDoc("x", { 1: "OLDER" })];
    expect(await hydrateLocalFromFirestore("u1")).toBe(0);
    expect(storage.get(PROGRESS_PREFIX + "x")).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it("notifies subscribers exactly once however many chapters changed", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribePracticeProgress(listener);
    firestore.docs = [remoteDoc("a", { 1: "A" }), remoteDoc("b", { 1: "B" }), remoteDoc("c", { 1: "C" })];
    expect(await hydrateLocalFromFirestore("u1")).toBe(3);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("resolves to null, and leaves storage alone, when Firestore cannot be read", async () => {
    firestore.fail = true;
    expect(await hydrateLocalFromFirestore("u1")).toBeNull();
    expect(storage.size).toBe(0);
  });

  it("tolerates a document with no answers", async () => {
    firestore.docs = [{ id: "empty", data: () => ({}) }];
    expect(await hydrateLocalFromFirestore("u1")).toBe(0);
    expect(loadLocalProgress("empty")).toBeNull();
    expect(EMPTY_PROGRESS).toEqual({ answers: {}, correctAnswers: {} });
  });
});
