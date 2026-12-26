// userRoutesAuth.test — every API route that acts on one user's data takes the user from the verified token, never from the request
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyIdToken, InvalidTokenError, KeysUnavailableError, queries } = vi.hoisted(() => {
  class InvalidTokenError extends Error {}
  class KeysUnavailableError extends Error {}
  const q = () => vi.fn().mockResolvedValue(null);
  return {
    verifyIdToken: vi.fn(),
    InvalidTokenError,
    KeysUnavailableError,
    queries: {
      getPyqMockAnsweredCounts: q(),
      fetchUserMockTrend: q(),
      getStoredPyqMockResult: q(),
      fetchOrComputePyqMockAnalysis: q(),
      gradeAndSavePyqMockAttempt: vi.fn().mockResolvedValue({ completedAt: new Date(0) }),
      getStoredResult: q(),
      getDailyDoseStreak: q(),
      fetchProfileActivity: q(),
      gradeAndSaveAttempt: vi.fn().mockResolvedValue({ completedAt: new Date(0) }),
      recordPracticeAnswers: vi.fn().mockResolvedValue(1),
      getMyPlan: q(),
      savePlanSettings: vi.fn().mockResolvedValue(true),
      fetchDueReviews: vi.fn().mockResolvedValue({ count: 0, items: [] }),
      gradeReview: vi.fn().mockResolvedValue({ ok: true, result: { correct: true, correctAnswer: "A", solution: null } }),
      saveTopicLearning: vi.fn().mockResolvedValue(undefined),
    },
  };
});

vi.mock("@/lib/verifyIdToken", () => ({ verifyIdToken, InvalidTokenError, KeysUnavailableError }));
vi.mock("@/lib/pyqQueries", () => ({
  getPyqMockAnsweredCounts: queries.getPyqMockAnsweredCounts,
  fetchUserMockTrend: queries.fetchUserMockTrend,
  getStoredPyqMockResult: queries.getStoredPyqMockResult,
  fetchOrComputePyqMockAnalysis: queries.fetchOrComputePyqMockAnalysis,
  gradeAndSavePyqMockAttempt: queries.gradeAndSavePyqMockAttempt,
  DuplicatePyqAttemptError: class extends Error {},
}));
vi.mock("@/lib/dailyQuizQueries", () => ({
  getStoredResult: queries.getStoredResult,
  gradeAndSaveAttempt: queries.gradeAndSaveAttempt,
  DuplicateAttemptError: class extends Error {},
}));
vi.mock("@/lib/dailyDoseQueries", () => ({ getDailyDoseStreak: queries.getDailyDoseStreak }));
vi.mock("@/lib/profileActivity", () => ({ fetchProfileActivity: queries.fetchProfileActivity }));
vi.mock("@/lib/answerLog", () => ({ recordPracticeAnswers: queries.recordPracticeAnswers }));
vi.mock("@/lib/planQueries", () => ({ getMyPlan: queries.getMyPlan, savePlanSettings: queries.savePlanSettings }));
vi.mock("@/lib/learningQueries", () => ({ saveTopicLearning: queries.saveTopicLearning }));
vi.mock("@/lib/reviewQueries", () => ({
  fetchDueReviews: queries.fetchDueReviews,
  gradeReview: queries.gradeReview,
  REVIEW_REJECTION: { notDue: "not_due", unavailable: "unavailable" },
}));

type Handler = (request: NextRequest, ctx: { params: Promise<{ paperSlug: string }> }) => Promise<Response>;

type RouteModule = Record<string, Handler>;

type UserRoute = {
  file: string;
  load: () => Promise<RouteModule>;
  method: "GET" | "POST" | "PUT";
  /** Request path and query, without any uid. */
  url: string;
  /** A body that passes the route's own validation, so a rejected token is the only reason for a 4xx. */
  body?: Record<string, unknown>;
  query: keyof typeof queries;
};

const PAPER = "cat-2024-slot-1-question-paper-solved";
const MOCK_ANSWERS = { responses: {}, timings: {}, totalTimeSeconds: 10 };

const USER_ROUTES: UserRoute[] = [
  { file: "pyq/progress", load: () => import("../app/api/pyq/progress/route") as Promise<RouteModule>, method: "GET", url: "/api/pyq/progress", query: "getPyqMockAnsweredCounts" },
  { file: "pyq/mock/trend", load: () => import("../app/api/pyq/mock/trend/route") as Promise<RouteModule>, method: "GET", url: "/api/pyq/mock/trend", query: "fetchUserMockTrend" },
  { file: "pyq/[paperSlug]/result", load: () => import("../app/api/pyq/[paperSlug]/result/route") as Promise<RouteModule>, method: "GET", url: `/api/pyq/${PAPER}/result`, query: "getStoredPyqMockResult" },
  { file: "pyq/[paperSlug]/analysis", load: () => import("../app/api/pyq/[paperSlug]/analysis/route") as Promise<RouteModule>, method: "GET", url: `/api/pyq/${PAPER}/analysis`, query: "fetchOrComputePyqMockAnalysis" },
  { file: "pyq/[paperSlug]/submit", load: () => import("../app/api/pyq/[paperSlug]/submit/route") as Promise<RouteModule>, method: "POST", url: `/api/pyq/${PAPER}/submit`, body: MOCK_ANSWERS, query: "gradeAndSavePyqMockAttempt" },
  { file: "daily-challenge-result", load: () => import("../app/api/daily-challenge-result/route") as Promise<RouteModule>, method: "GET", url: "/api/daily-challenge-result?date=2026-01-01", query: "getStoredResult" },
  { file: "daily-dose/streak", load: () => import("../app/api/daily-dose/streak/route") as Promise<RouteModule>, method: "GET", url: "/api/daily-dose/streak", query: "getDailyDoseStreak" },
  { file: "profile/activity", load: () => import("../app/api/profile/activity/route") as Promise<RouteModule>, method: "GET", url: "/api/profile/activity", query: "fetchProfileActivity" },
  { file: "submit-attempt", load: () => import("../app/api/submit-attempt/route") as Promise<RouteModule>, method: "POST", url: "/api/submit-attempt", body: { date: "2026-01-01", ...MOCK_ANSWERS }, query: "gradeAndSaveAttempt" },
  { file: "me/answers", load: () => import("../app/api/me/answers/route") as Promise<RouteModule>, method: "POST", url: "/api/me/answers", body: { answers: [{ setKey: "varc-rc-1", qNum: 1, given: "A", timeSec: null }] }, query: "recordPracticeAnswers" },
  { file: "me/plan", load: () => import("../app/api/me/plan/route") as Promise<RouteModule>, method: "GET", url: "/api/me/plan", query: "getMyPlan" },
  { file: "me/plan", load: () => import("../app/api/me/plan/route") as Promise<RouteModule>, method: "PUT", url: "/api/me/plan", body: { targetPercentile: 95 }, query: "savePlanSettings" },
  { file: "me/learning", load: () => import("../app/api/me/learning/route") as Promise<RouteModule>, method: "POST", url: "/api/me/learning", body: { topicKey: "percentages", mode: "known" }, query: "saveTopicLearning" },
  { file: "me/reviews", load: () => import("../app/api/me/reviews/route") as Promise<RouteModule>, method: "GET", url: "/api/me/reviews", query: "fetchDueReviews" },
  { file: "me/reviews", load: () => import("../app/api/me/reviews/route") as Promise<RouteModule>, method: "POST", url: "/api/me/reviews", body: { qid: "507f1f77bcf86cd799439011", given: "A", timeSec: 20 }, query: "gradeReview" },
];

/** Routes that are meant to be callable without a user token, each with the reason. */
const PUBLIC_ROUTES: Record<string, string> = {
  "admin/email/inactive-segment": "machine-to-machine, guarded by ADMIN_SYNC_SECRET",
  "webhooks/resend": "guarded by the Resend webhook signature",
  "cron/plan-reminders": "Vercel Cron, guarded by CRON_SECRET; acts on no single user from the request",
  "cron/cohort-stats": "Vercel Cron, guarded by CRON_SECRET; writes one cohort-wide document, nothing personal",
  "dev/e2e-reset": "404 unless serverAuthEmulatorHost() (never production or Vercel); deletes only emulator and .test students",
  "daily-quiz": "today's questions, no user data",
  "practice/dilr": "practice content",
  "practice/dilr/[setNumber]": "practice content",
  "practice/dilr/[setNumber]/solution": "practice solutions are public by design",
  "practice/questions": "practice content",
  "practice/questions/[id]/solution": "practice solutions are public by design",
  "practice/rcs/[rcNumber]": "practice content",
  "practice/rcs/[rcNumber]/solution/[qNum]": "practice solutions are public by design",
  "pyq/papers": "paper catalogue",
  "pyq/[paperSlug]": "paper content",
  "pyq/[paperSlug]/mock": "paper content for the mock test",
};

/** Routes that already call requireUser and are not part of the nine this item changed. */
const SELF_AUTHENTICATED = ["me/profile"];

const API_DIR = join(process.cwd(), "src", "app", "api");

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? routeFiles(full) : name === "route.ts" ? [full] : [];
  });
}
const routeId = (file: string) => relative(API_DIR, file).split(sep).slice(0, -1).join("/");

const USER = { uid: "uid-of-the-token", email: "a@example.com", name: null };
const OTHER_UID = "uid-of-someone-else";

async function call(route: UserRoute, init: { token?: string | null; withForeignUid?: boolean } = {}) {
  const { token = "Bearer good-token", withForeignUid = false } = init;
  const url = new URL(route.url, "http://localhost");
  const body = route.body && { ...route.body, ...(withForeignUid ? { uid: OTHER_UID } : {}) };
  if (withForeignUid) url.searchParams.set("uid", OTHER_UID);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) headers.authorization = token;
  const request = new NextRequest(url, {
    method: route.method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const mod = await route.load();
  return mod[route.method](request, { params: Promise.resolve({ paperSlug: PAPER }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  verifyIdToken.mockResolvedValue(USER);
});

describe.each(USER_ROUTES)("$method /api/$file", (route) => {
  const noQueryRan = () => expect(queries[route.query]).not.toHaveBeenCalled();

  it("answers 401 with no Authorization header, before touching the database", async () => {
    expect((await call(route, { token: null })).status).toBe(401);
    expect(verifyIdToken).not.toHaveBeenCalled();
    noQueryRan();
  });

  it("answers 401 for a header that is not a bearer token", async () => {
    expect((await call(route, { token: "Basic abc" })).status).toBe(401);
    noQueryRan();
  });

  it("answers 401 when the token is rejected", async () => {
    verifyIdToken.mockRejectedValue(new InvalidTokenError("expired"));
    expect((await call(route, { token: "Bearer bad" })).status).toBe(401);
    noQueryRan();
  });

  it("answers 503, not 401, when Google's keys cannot be fetched", async () => {
    verifyIdToken.mockRejectedValue(new KeysUnavailableError("offline"));
    expect((await call(route, { token: "Bearer any" })).status).toBe(503);
    noQueryRan();
  });

  it.runIf(route.method !== "GET")("answers 401, not 400, for an unsigned request with a malformed body", async () => {
    const request = new NextRequest(new URL(route.url, "http://localhost"), { method: route.method, body: "{not json" });
    const mod = await route.load();
    expect((await mod[route.method](request, { params: Promise.resolve({ paperSlug: PAPER }) })).status).toBe(401);
    noQueryRan();
  });

  it("uses the uid in the token, and ignores one supplied in the URL or body", async () => {
    const res = await call(route, { token: "Bearer good", withForeignUid: true });
    expect(res.status).toBe(200);
    const calls = queries[route.query].mock.calls;
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls[0])).toContain(USER.uid);
    expect(JSON.stringify(calls[0])).not.toContain(OTHER_UID);
  });
});

describe("every route under src/app/api", () => {
  const files = routeFiles(API_DIR);
  const userRouteIds = new Set(USER_ROUTES.map((r) => r.file));

  it("is either checked above or on the public allowlist", () => {
    const unclassified = files
      .map(routeId)
      .filter((id) => !userRouteIds.has(id) && !SELF_AUTHENTICATED.includes(id) && !(id in PUBLIC_ROUTES));
    expect(unclassified).toEqual([]);
  });

  it("has no stale entry in either list", () => {
    const ids = new Set(files.map(routeId));
    const stale = [...userRouteIds, ...SELF_AUTHENTICATED, ...Object.keys(PUBLIC_ROUTES)].filter((id) => !ids.has(id));
    expect(stale).toEqual([]);
  });

  it("never reads a uid from the query string or the request body", () => {
    const offenders = USER_ROUTES.filter(({ file }) => {
      const source = readFileSync(join(API_DIR, file, "route.ts"), "utf8");
      return (
        /searchParams\.get\(\s*["'](uid|userId)["']\s*\)/.test(source) ||
        /(uid|userId)\??\s*:\s*string/.test(source) ||
        /\{[^}]*(uid|userId)[^}]*\}\s*=\s*(body|await request\.json\(\))/.test(source)
      );
    });
    expect(offenders.map((r) => r.file)).toEqual([]);
  });

  it("calls requireUser in every route that acts on a user", () => {
    const ids = [...userRouteIds, ...SELF_AUTHENTICATED];
    const missing = ids.filter(
      (id) => !readFileSync(join(API_DIR, id, "route.ts"), "utf8").includes("requireUser(request)"),
    );
    expect(missing).toEqual([]);
  });
});
