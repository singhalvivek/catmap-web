// planReminders — finds the students due a plan reminder, holds out a stable 10%, emails the rest their next step and logs every decision in plan_reminders
import { createHash } from "node:crypto";
import { getDb } from "./mongodb";
import { getMyPlan } from "./planQueries";
import { toNextStep } from "./planView";
import { dateIST, daysBetween } from "./dateIST";
import { sendEmail } from "./email/resendEmail";
import { planReminderEmail } from "./email/planReminderEmail";
import { ENV } from "@/config/env";
import { requiredServerEnv } from "@/config/requireEnv";
import { serverAuthEmulatorHost } from "@/config/authEmulator";
import { ANSWER_LOG_COLLECTION, PLAN_REMINDERS_COLLECTION, STUDY_PLANS_COLLECTION } from "@/constants/collections";
import { CONSENT_CHANNEL, TEST_ADDRESS, USER_PROFILES_COLLECTION } from "@/constants/userProfile";
import type { UpNextItem, UpNextKind } from "@/app/cat-prep/models/learner";
import type { UserProfileDoc } from "@/app/cat-prep/models/userProfile";

const DAY_MS = 86400000;
/** A day or two off is normal; a nudge sooner reads as nagging. */
const AWAY_MIN_DAYS = 2;
/** Gone longer than this, "your next step" no longer fits; winning someone back is a different email. */
const AWAY_MAX_DAYS = 14;
const REMINDER_GAP_DAYS = 3;
export const HOLDOUT_PERCENT = 10;
/** Part of the holdout hash: changing it reshuffles the groups, which would spoil a comparison already running. */
const HOLDOUT_SALT = "plan-reminder-v1";
/**
 * Students handled per run. Resend allows about 2 requests a second, so sends are paced, and a run
 * this size fits the function's 60 seconds; anyone left over is due again tomorrow.
 */
const RUN_CAP = 40;
const PLAN_CONCURRENCY = 4;
const SEND_GAP_MS = 600;
const ERROR_MAX_LENGTH = 500;

type ReminderDoc = {
  uid: string;
  at: Date;
  holdout: boolean;
  /** Null when the student had no next step to name (skipped). */
  itemKind: UpNextKind | null;
  itemHref: string | null;
  sent: boolean;
  /** No next step: nothing sent, but logged so they don't take a place at the front of every run. */
  skipped?: boolean;
  error?: string;
};

export type DueStudent = { uid: string; email: string; firstName: string | null; lastAnswerAt: Date };

export type ReminderPreview = { uid: string; holdout: boolean; itemKind: UpNextKind };

export type ReminderRun = {
  dryRun: boolean;
  due: number;
  emailed: number;
  heldOut: number;
  /** No next step to name (or the plan could not be read): nothing to remind about. */
  skipped: number;
  failed: number;
  /** Dry run only: who would be emailed or held out. */
  students?: ReminderPreview[];
};

let remindersIndexReady: Promise<void> | null = null;

async function reminders() {
  const db = await getDb();
  const collection = db.collection<ReminderDoc>(PLAN_REMINDERS_COLLECTION);
  remindersIndexReady ??= collection
    .createIndex({ uid: 1, at: -1 }, { name: "uid_at" })
    .then(() => undefined)
    .catch((err) => {
      remindersIndexReady = null;
      throw err;
    });
  await remindersIndexReady;
  return collection;
}

/** Stable per student, so they stay in one group from run to run. */
export function isHeldOut(uid: string): boolean {
  const digest = createHash("sha256").update(`${HOLDOUT_SALT}:${uid}`).digest();
  return digest.readUInt32BE(0) % 100 < HOLDOUT_PERCENT;
}

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

/**
 * Students with a running plan who asked for updates by email, whose last live answer was 2–14 days ago,
 * and who had no reminder (sent or held out) in the last 3 days; longest away first, as they leave the window soonest.
 */
export async function findDueStudents(now: Date): Promise<DueStudent[]> {
  const db = await getDb();
  const planned = (await db.collection(STUDY_PLANS_COLLECTION).distinct("uid", { strategy: { $ne: null } })) as string[];
  if (planned.length === 0) return [];

  const profiles = await db
    .collection<UserProfileDoc>(USER_PROFILES_COLLECTION)
    .find({ uid: { $in: planned }, [`consents.${CONSENT_CHANNEL.email}.granted`]: true }, { projection: { uid: 1, email: 1, name: 1 } })
    .toArray();
  const reachable = new Map(profiles.filter((p) => p.email && !TEST_ADDRESS.test(p.email)).map((p) => [p.uid, p]));
  if (reachable.size === 0) return [];
  const uids = [...reachable.keys()];

  // Only the window's own answers are read: anyone whose last answer is older has none in it.
  const [lastAnswers, recentlyReminded] = await Promise.all([
    db
      .collection(ANSWER_LOG_COLLECTION)
      .aggregate<{ _id: string; last: Date }>([
        { $match: { uid: { $in: uids }, imported: false, at: { $gte: daysBefore(now, AWAY_MAX_DAYS) } } },
        { $group: { _id: "$uid", last: { $max: "$at" } } },
        { $match: { last: { $lte: daysBefore(now, AWAY_MIN_DAYS) } } },
        { $sort: { last: 1 } },
      ])
      .toArray(),
    // A failed send does not count, so it is retried on the next run.
    (await reminders()).distinct("uid", {
      uid: { $in: uids },
      at: { $gte: daysBefore(now, REMINDER_GAP_DAYS) },
      $or: [{ sent: true }, { holdout: true }, { skipped: true }],
    }) as Promise<string[]>,
  ]);

  const skip = new Set(recentlyReminded);
  return lastAnswers.flatMap(({ _id: uid, last }) => {
    const profile = reachable.get(uid);
    if (!profile || skip.has(uid)) return [];
    return [{ uid, email: profile.email, firstName: profile.name?.trim().split(/\s+/)[0] || null, lastAnswerAt: last }];
  });
}

async function nextItem(uid: string, now: Date): Promise<UpNextItem | null> {
  try {
    return toNextStep(await getMyPlan(uid, now, { light: true })).item;
  } catch (err) {
    console.error("[planReminders] plan not read", uid, err);
    return null;
  }
}

async function inBatches<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runPlanReminders(opts: { now: Date; dryRun: boolean }): Promise<ReminderRun> {
  const { now } = opts;
  // A local e2e run's students are made up and its database may be the real one: it only ever previews.
  const dryRun = opts.dryRun || serverAuthEmulatorHost() !== null;
  const sender = dryRun ? null : { from: requiredServerEnv("RESEND_REMINDER_FROM"), log: await reminders() };
  const due = await findDueStudents(now);
  const picked = await inBatches(due.slice(0, RUN_CAP), PLAN_CONCURRENCY, async (student) => ({ student, item: await nextItem(student.uid, now) }));

  const run: ReminderRun = { dryRun, due: due.length, emailed: 0, heldOut: 0, skipped: 0, failed: 0 };
  const students: ReminderPreview[] = [];
  let lastSendAt = 0;

  for (const { student, item } of picked) {
    if (!item) {
      run.skipped += 1;
      if (sender) await sender.log.insertOne({ uid: student.uid, at: new Date(), holdout: false, itemKind: null, itemHref: null, sent: false, skipped: true });
      continue;
    }
    const holdout = isHeldOut(student.uid);
    if (holdout) run.heldOut += 1;
    if (!sender) {
      students.push({ uid: student.uid, holdout, itemKind: item.kind });
      continue;
    }

    // The row goes in before the send, marked sent: if writing it failed after a send, tomorrow's run would mail the
    // student again. A failed send is marked back down below, so it is retried the next day.
    const row: ReminderDoc = { uid: student.uid, at: new Date(), holdout, itemKind: item.kind, itemHref: item.href, sent: !holdout };
    const { insertedId } = await sender.log.insertOne(row);
    if (!holdout) {
      const content = planReminderEmail({
        firstName: student.firstName,
        daysAway: daysBetween(dateIST(student.lastAnswerAt), dateIST(now)),
        item,
        siteUrl: ENV.SITE_URL,
      });
      await pause(Math.max(0, lastSendAt + SEND_GAP_MS - Date.now()));
      lastSendAt = Date.now();
      try {
        await sendEmail({
          from: sender.from,
          to: student.email,
          subject: content.subject,
          text: content.text,
          html: content.html,
          headers: { "List-Unsubscribe": `<${content.stopUrl}>` },
          idempotencyKey: `plan-reminder/${student.uid}/${dateIST(now)}`,
        });
        run.emailed += 1;
      } catch (err) {
        const error = (err instanceof Error ? err.message : String(err)).slice(0, ERROR_MAX_LENGTH);
        run.failed += 1;
        console.error("[planReminders] send failed", student.uid, err);
        await sender.log.updateOne({ _id: insertedId }, { $set: { sent: false, error } });
      }
    }
  }
  return dryRun ? { ...run, students } : run;
}
