// practiceProgressHydration.test — syncing practice answers after sign-in: the pull fills gaps, never overwrites or deletes and notifies once; the push uploads only what the account lacks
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

import { doc, setDoc } from "firebase/firestore";
import {
  EMPTY_PROGRESS,
  PROGRESS_PREFIX,
  deviceAnswersBelongTo,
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
    key: (i: number) => [...storage.keys()][i] ?? null,
    get length() {
      return storage.size;
    },
  });
  vi.mocked(setDoc).mockClear();
  vi.mocked(doc).mockImplementation(((_db: unknown, ...path: string[]) => path.join("/")) as unknown as typeof doc);
});

describe("deviceAnswersBelongTo", () => {
  it("is true for the device's owner until someone else signs in here", async () => {
    await hydrateLocalFromFirestore("owner");
    expect(deviceAnswersBelongTo("owner")).toBe(true);
    expect(deviceAnswersBelongTo("guest")).toBe(false);

    // The guest's answers are pulled into this device's storage, and sign-out does not clear them.
    firestore.docs = [remoteDoc("varc-rc-1", { 1: "A" }, { 1: "B" })];
    await hydrateLocalFromFirestore("guest");
    expect(deviceAnswersBelongTo("owner")).toBe(false);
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

describe("hydrateLocalFromFirestore, upload", () => {
  const local = (key: string, answers: Record<string, string>, correctAnswers: Record<string, string> = {}) =>
    storage.set(PROGRESS_PREFIX + key, JSON.stringify({ answers, correctAnswers }));
  const uploadedPaths = () => vi.mocked(setDoc).mock.calls.map(([ref]) => ref as unknown as string);

  it("uploads chapters answered while signed out that the account doesn't have", async () => {
    local("dilr-arrangements-8", { 1: "A", 2: "C" }, { 1: "A", 2: "B" });
    expect(await hydrateLocalFromFirestore("u1")).toBe(0);
    expect(uploadedPaths()).toEqual(["users/u1/practiceProgress/dilr-arrangements-8"]);
    expect(vi.mocked(setDoc).mock.calls[0][1]).toMatchObject({ answers: { 1: "A", 2: "C" } });
  });

  it("uploads only the questions the account lacks, never one it holds", async () => {
    firestore.docs = [remoteDoc("same", { 1: "A" }, { 1: "A" }), remoteDoc("more-here", { 1: "D" })];
    local("same", { 1: "A" }, { 1: "A" });
    local("more-here", { 1: "A", 2: "B" });
    await hydrateLocalFromFirestore("u1");
    expect(uploadedPaths()).toEqual(["users/u1/practiceProgress/more-here"]);
    expect(vi.mocked(setDoc).mock.calls[0][1]).toMatchObject({ answers: { 2: "B" }, correctAnswers: {} });
    expect(vi.mocked(setDoc).mock.calls[0][1]).not.toMatchObject({ answers: { 1: "A" } });
  });

  it("gives the device's answers to the first account that signs in, and never copies them into another", async () => {
    local("dilr-arrangements-8", { 1: "A" });
    await hydrateLocalFromFirestore("owner");
    expect(storage.get("sn_practice_owner")).toBe("owner");
    expect(uploadedPaths()).toEqual(["users/owner/practiceProgress/dilr-arrangements-8"]);

    vi.mocked(setDoc).mockClear();
    local("quant-a", { 1: "B" });
    await hydrateLocalFromFirestore("someone-else");
    expect(setDoc).not.toHaveBeenCalled();
    expect(storage.get("sn_practice_owner")).toBe("owner");
  });

  it("still pulls a second account's own answers onto a shared device", async () => {
    storage.set("sn_practice_owner", "owner");
    firestore.docs = [remoteDoc("varc-rc-3", { 1: "B" })];
    expect(await hydrateLocalFromFirestore("someone-else")).toBe(1);
    expect(loadLocalProgress("varc-rc-3")).toEqual({ answers: { 1: "B" }, correctAnswers: {} });
  });

  it("uploads nothing when the account can't be read", async () => {
    firestore.fail = true;
    local("dilr-arrangements-8", { 1: "A" });
    expect(await hydrateLocalFromFirestore("u1")).toBeNull();
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("ignores other localStorage keys", async () => {
    storage.set("sn_theme", "dark");
    await hydrateLocalFromFirestore("u1");
    expect(setDoc).not.toHaveBeenCalled();
  });
});
