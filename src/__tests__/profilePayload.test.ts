// profilePayload.test — the profile's kept copy is validated, and a failed part throws only when a copy is kept, so a good copy is never replaced by empty figures and a first visit still shows what loaded
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";

const h = vi.hoisted(() => ({
  responses: {} as Record<string, Response>,
  statuses: {} as Record<number, string>,
  statusesFail: false,
  practice: [] as { answers?: Record<string, string> }[],
  kept: null as unknown,
}));
vi.mock("../app/cat-prep/lib/userDataCache", () => ({ readUserCache: () => h.kept }));
vi.mock("../app/cat-prep/lib/practiceProgressStore", () => ({ practiceProgressCollection: () => ({}) }));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  getDocs: async () => ({ forEach: (cb: (d: { data: () => unknown }) => void) => h.practice.forEach((p) => cb({ data: () => p })) }),
}));
vi.mock("../app/cat-prep/lib/progressStore", () => ({
  getAllProgressStatuses: async () => {
    if (h.statusesFail) throw new Error("firestore");
    return h.statuses;
  },
}));
vi.mock("../app/cat-prep/lib/authedFetch", () => ({
  authedFetch: async (path: string) => h.responses[path] ?? new Response("null", { status: 404 }),
}));

import { isProfilePayload, loadProfile, NO_ACTIVITY, NO_EXTRA } from "../app/cat-prep/lib/profilePayload";
import { PROFILE_ACTIVITY_API_PATH, PYQ_MOCK_TREND_API_PATH } from "../constants/routes";

const user = { uid: "u1" } as User;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  h.responses = {
    [PROFILE_ACTIVITY_API_PATH]: json(NO_ACTIVITY),
    [PYQ_MOCK_TREND_API_PATH]: json([]),
  };
  h.statuses = { 1: "COMPLETED", 2: "IN_PROGRESS", 3: "COMPLETED" };
  h.statusesFail = false;
  h.practice = [{ answers: { 1: "A", 2: "B" } }, {}];
  h.kept = null;
});

describe("loadProfile", () => {
  it("adds up topics and practice answers", async () => {
    expect(await loadProfile(user)).toEqual({
      activity: NO_ACTIVITY,
      trend: [],
      statuses: h.statuses,
      extra: { completed: 2, started: 1, percentylAnswered: 2 },
      complete: true,
    });
  });

  it("throws when any part fails and a copy is kept, so the copy stays", async () => {
    h.kept = { activity: NO_ACTIVITY, trend: [], statuses: {}, extra: NO_EXTRA, complete: true };
    h.responses[PROFILE_ACTIVITY_API_PATH] = json({}, 500);
    await expect(loadProfile(user)).rejects.toThrow("500");
    h.responses[PROFILE_ACTIVITY_API_PATH] = json(NO_ACTIVITY);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json({}, 502);
    await expect(loadProfile(user)).rejects.toThrow("502");
    h.responses[PROFILE_ACTIVITY_API_PATH] = json(NO_ACTIVITY);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json([]);
    h.statusesFail = true;
    await expect(loadProfile(user)).rejects.toThrow("firestore");
  });

  it("shows the parts that loaded when nothing is kept", async () => {
    h.responses[PYQ_MOCK_TREND_API_PATH] = json({}, 502);
    h.statusesFail = true;
    expect(await loadProfile(user)).toEqual({
      activity: NO_ACTIVITY,
      trend: [],
      statuses: {},
      extra: { completed: 0, started: 0, percentylAnswered: 2 },
      complete: false,
    });
  });
});

describe("isProfilePayload", () => {
  const good = { activity: NO_ACTIVITY, trend: [], statuses: { 1: "COMPLETED" }, extra: NO_EXTRA, complete: true };

  it("accepts a loaded profile", () => {
    expect(isProfilePayload(good)).toBe(true);
  });

  it("rejects a broken one", () => {
    expect(isProfilePayload({ ...good, statuses: { 1: "DONE" } })).toBe(false);
    expect(isProfilePayload({ ...good, activity: { days: [] } })).toBe(false);
    expect(isProfilePayload({ ...good, extra: { completed: 1 } })).toBe(false);
    expect(isProfilePayload({ ...good, trend: null })).toBe(false);
    expect(isProfilePayload({ ...good, complete: false })).toBe(false);
    expect(isProfilePayload(null)).toBe(false);
  });
});
