// planReminders.test — who is due a plan reminder, the stable holdout, the email's links, and the cron route's guard and dry run
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SITE = "https://www.studynaksha.com";
const CRON_SECRET = "cron-secret-for-tests";

const { getDb, getMyPlan, toNextStep, db } = vi.hoisted(() => {
  for (const name of [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
  ]) {
    process.env[name] = "x";
  }
  process.env.NEXT_PUBLIC_SITE_URL = "https://www.studynaksha.com";
  const db = {
    planned: vi.fn(),
    profiles: vi.fn(),
    lastAnswers: vi.fn(),
    recent: vi.fn(),
    insertOne: vi.fn(async () => ({ insertedId: "row-1" })),
    updateOne: vi.fn(async () => ({ modifiedCount: 1 })),
  };
  const collections: Record<string, object> = {
    study_plans: { distinct: () => db.planned() },
    user_profiles: { find: () => ({ toArray: () => db.profiles() }) },
    answer_log: { aggregate: () => ({ toArray: () => db.lastAnswers() }) },
    plan_reminders: { createIndex: async () => "uid_at", distinct: () => db.recent(), insertOne: db.insertOne, updateOne: db.updateOne },
  };
  return {
    db,
    getDb: vi.fn(async () => ({ collection: (name: string) => collections[name] })),
    getMyPlan: vi.fn(),
    toNextStep: vi.fn(),
  };
});

vi.mock("@/lib/mongodb", () => ({ getDb }));
vi.mock("@/lib/planQueries", () => ({ getMyPlan }));
vi.mock("@/lib/planView", () => ({ toNextStep }));

import { findDueStudents, HOLDOUT_PERCENT, isHeldOut, runPlanReminders } from "@/lib/planReminders";
import { planReminderEmail } from "@/lib/email/planReminderEmail";
import { GET } from "@/app/api/cron/plan-reminders/route";
import type { UpNextItem } from "@/app/cat-prep/models/learner";

const NOW = new Date("2026-12-26T03:30:00Z");
const FIVE_DAYS_AGO = new Date(NOW.getTime() - 5 * 86400000);
const ITEM: UpNextItem = {
  kind: "continue",
  topicKey: "qa-percentages",
  title: "Continue Percentages · 12 questions left",
  why: "Where you left off: question 9 of 20.",
  href: "/cat-prep/practice/quant/arithmetic/percentages?q=9",
};

const uidWhere = (heldOut: boolean) => {
  for (let i = 0; ; i++) if (isHeldOut(`uid-${i}`) === heldOut) return `uid-${i}`;
};
const profile = (uid: string, email: string) => ({ uid, email, name: "Asha Rao" });

/** One student with a plan, opted in, away five days, with no recent reminder. */
function oneDueStudent(uid: string) {
  db.planned.mockResolvedValue([uid]);
  db.profiles.mockResolvedValue([profile(uid, `${uid}@example.com`)]);
  db.lastAnswers.mockResolvedValue([{ _id: uid, last: FIVE_DAYS_AGO }]);
  db.recent.mockResolvedValue([]);
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("RESEND_REMINDER_FROM", "StudyNaksha <plan@updates.studynaksha.com>");
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
  getMyPlan.mockResolvedValue({});
  toNextStep.mockReturnValue({ item: ITEM });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("isHeldOut", () => {
  it("puts a student in the same group every time", () => {
    for (let i = 0; i < 50; i++) expect(isHeldOut(`uid-${i}`)).toBe(isHeldOut(`uid-${i}`));
  });

  it("holds out about 10% of many students", () => {
    const n = 20000;
    const held = Array.from({ length: n }, (_, i) => isHeldOut(`student-${i}`)).filter(Boolean).length;
    expect(Math.abs(held / n - HOLDOUT_PERCENT / 100)).toBeLessThan(0.01);
  });
});

describe("findDueStudents", () => {
  it("leaves out .test addresses and anyone reminded in the last 3 days", async () => {
    db.planned.mockResolvedValue(["a", "b", "c"]);
    db.profiles.mockResolvedValue([profile("a", "a@example.com"), profile("b", "b@student.test"), profile("c", "c@example.com")]);
    db.lastAnswers.mockResolvedValue([
      { _id: "a", last: FIVE_DAYS_AGO },
      { _id: "b", last: FIVE_DAYS_AGO },
      { _id: "c", last: FIVE_DAYS_AGO },
    ]);
    db.recent.mockResolvedValue(["c"]);
    expect(await findDueStudents(NOW)).toEqual([{ uid: "a", email: "a@example.com", firstName: "Asha", lastAnswerAt: FIVE_DAYS_AGO }]);
  });

  it("reads nothing more when no one has a running plan", async () => {
    db.planned.mockResolvedValue([]);
    expect(await findDueStudents(NOW)).toEqual([]);
    expect(db.profiles).not.toHaveBeenCalled();
  });
});

describe("runPlanReminders", () => {
  it("emails a due student their next step and logs it", async () => {
    const uid = uidWhere(false);
    oneDueStudent(uid);
    const run = await runPlanReminders({ now: NOW, dryRun: false });
    expect(run).toMatchObject({ dryRun: false, due: 1, emailed: 1, heldOut: 0, failed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const body = JSON.parse(String(init.body));
    expect(body.to).toBe(`${uid}@example.com`);
    expect(body.subject).toBe(`Your next step: ${ITEM.title}`);
    expect(body.headers["List-Unsubscribe"]).toBe(`<${SITE}/cat-prep/profile>`);
    expect(db.insertOne).toHaveBeenCalledWith(expect.objectContaining({ uid, holdout: false, itemKind: "continue", itemHref: ITEM.href, sent: true }));
  });

  it("logs a held-out student without emailing them", async () => {
    const uid = uidWhere(true);
    oneDueStudent(uid);
    const run = await runPlanReminders({ now: NOW, dryRun: false });
    expect(run).toMatchObject({ emailed: 0, heldOut: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.insertOne).toHaveBeenCalledWith(expect.objectContaining({ uid, holdout: true, sent: false }));
  });

  it("skips a student with no next step to name, logged so they don't lead every run", async () => {
    oneDueStudent(uidWhere(false));
    toNextStep.mockReturnValue({ item: null });
    expect(await runPlanReminders({ now: NOW, dryRun: false })).toMatchObject({ skipped: 1, emailed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.insertOne).toHaveBeenCalledWith(expect.objectContaining({ skipped: true, sent: false }));
  });

  it("logs a failed send so the run carries on", async () => {
    oneDueStudent(uidWhere(false));
    fetchMock.mockResolvedValue(new Response("rate limited", { status: 429 }));
    expect(await runPlanReminders({ now: NOW, dryRun: false })).toMatchObject({ emailed: 0, failed: 1 });
    expect(db.updateOne).toHaveBeenCalledWith({ _id: "row-1" }, { $set: { sent: false, error: "Resend emails 429: rate limited" } });
  });

  it("only previews in a dry run: no email, no log", async () => {
    const uid = uidWhere(false);
    oneDueStudent(uid);
    const run = await runPlanReminders({ now: NOW, dryRun: true });
    expect(run).toMatchObject({ dryRun: true, due: 1, students: [{ uid, holdout: false, itemKind: "continue" }] });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.insertOne).not.toHaveBeenCalled();
  });

  it("never sends from a local e2e run, even when asked to", async () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    oneDueStudent(uidWhere(false));
    expect(await runPlanReminders({ now: NOW, dryRun: false })).toMatchObject({ dryRun: true });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.insertOne).not.toHaveBeenCalled();
  });
});

describe("planReminderEmail", () => {
  const email = planReminderEmail({ firstName: "Asha", daysAway: 5, item: ITEM, siteUrl: SITE });

  it("links to the item and the plan with the reminder's utm tags", () => {
    const itemUrl = new URL(email.text.match(/Start it: (\S+)/)?.[1] ?? "");
    expect(itemUrl.origin + itemUrl.pathname).toBe(`${SITE}/cat-prep/practice/quant/arithmetic/percentages`);
    expect(Object.fromEntries(itemUrl.searchParams)).toEqual({ q: "9", utm_source: "email", utm_medium: "reminder", utm_campaign: "plan" });
    expect(email.text).toContain(`${SITE}/cat-prep/plan?utm_source=email&utm_medium=reminder&utm_campaign=plan`);
    expect(email.html).toContain(itemUrl.toString().replace(/&/g, "&amp;"));
  });

  it("says how to stop, in the text and the HTML", () => {
    expect(email.stopUrl).toBe(`${SITE}/cat-prep/profile`);
    expect(email.text).toContain(`untick Updates on your profile: ${SITE}/cat-prep/profile`);
    expect(email.html).toContain(`href="${SITE}/cat-prep/profile"`);
  });

  it("says where they left off and never calls the plan free", () => {
    expect(email.text).toContain("5 days ago");
    expect(email.text).toContain(ITEM.why);
    expect(`${email.subject} ${email.text}`.toLowerCase()).not.toContain("free");
  });

  it("escapes the item's words in the HTML", () => {
    const html = planReminderEmail({ firstName: null, daysAway: 3, item: { ...ITEM, title: "Ratios <b>& more" }, siteUrl: SITE }).html;
    expect(html).toContain("Ratios &lt;b&gt;&amp; more");
    expect(html).toContain("Hi,");
  });
});

describe("GET /api/cron/plan-reminders", () => {
  const call = (auth: string | null, query = "") =>
    GET(new NextRequest(`http://localhost/api/cron/plan-reminders${query}`, { headers: auth ? { authorization: auth } : {} }));

  it.each([
    ["no Authorization header", null],
    ["a wrong secret", "Bearer not-the-secret"],
    ["the secret without the Bearer scheme", CRON_SECRET],
  ])("answers 401 for %s, before touching the database", async (_label, auth) => {
    expect((await call(auth)).status).toBe(401);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("runs a dry run with the right secret, sending and logging nothing", async () => {
    oneDueStudent(uidWhere(false));
    const res = await call(`Bearer ${CRON_SECRET}`, "?dryRun=1");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ dryRun: true, due: 1, emailed: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.insertOne).not.toHaveBeenCalled();
  });
});
