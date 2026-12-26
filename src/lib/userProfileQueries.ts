// userProfileQueries — Mongo reads and writes for user_profiles: details, consents and the email-list sync flag
import type { Collection, FindOneAndUpdateOptions, UpdateFilter } from "mongodb";
import { getDb } from "@/lib/mongodb";
import {
  CONSENT_CHANNEL,
  UPDATES_CONSENT_TEXT,
  USER_PROFILES_COLLECTION,
  type ConsentChannel,
  type ConsentSource,
} from "@/constants/userProfile";
import type {
  ConsentBasis,
  ConsentEntry,
  ProfileInput,
  ProfileView,
  UserProfileDoc,
} from "@/app/cat-prep/models/userProfile";
import type { VerifiedUser } from "@/lib/verifyIdToken";

/** The consent shown in the form no longer matches what is stored: it changed elsewhere. */
export class ConsentConflictError extends Error {}

const UPSERT_AFTER: FindOneAndUpdateOptions & { includeResultMetadata: false } = {
  upsert: true,
  returnDocument: "after",
  includeResultMetadata: false,
};

// The unique index is what stops two tabs (or a skip racing a save) from both inserting a
// profile. Created once per process and
// non-fatally, as in dailyQuizQueries: a failure must not take sign-in down.
let indexReady: Promise<void> | null = null;
function ensureUidIndex(col: Collection<UserProfileDoc>): Promise<void> {
  indexReady ??= col
    .createIndex({ uid: 1 }, { unique: true })
    .then(() => undefined)
    .catch((err: unknown) => {
      console.error(`[userProfileQueries] unique index on ${USER_PROFILES_COLLECTION}.uid NOT created:`, err);
    });
  return indexReady;
}

async function profiles(): Promise<Collection<UserProfileDoc>> {
  const col = (await getDb()).collection<UserProfileDoc>(USER_PROFILES_COLLECTION);
  await ensureUidIndex(col);
  return col;
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

/**
 * Two concurrent upserts on a missing uid: one inserts, the other hits the unique index.
 * By then the document exists, so running the same update again simply updates it.
 */
async function upsertProfile(
  col: Collection<UserProfileDoc>,
  uid: string,
  update: UpdateFilter<UserProfileDoc>,
): Promise<UserProfileDoc> {
  const run = () => col.findOneAndUpdate({ uid }, update, UPSERT_AFTER);
  let saved: UserProfileDoc | null;
  try {
    saved = await run();
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    saved = await run();
  }
  if (!saved) throw new Error("Profile upsert returned no document");
  return saved;
}

export async function getProfileDoc(uid: string): Promise<UserProfileDoc | null> {
  return (await profiles()).findOne({ uid });
}

export function toProfileView(doc: UserProfileDoc | null): ProfileView {
  return {
    exists: doc !== null,
    completed: Boolean(doc?.completedAt),
    details: {
      name: doc?.name,
      targetExam: doc?.targetExam,
      targetYear: doc?.targetYear,
      currentStatus: doc?.currentStatus,
      whatsapp: doc?.whatsapp ?? null,
    },
    targetPercentile: doc?.targetPercentile ?? null,
    // One box drives both channels and every withdrawal clears both, so email stands for it.
    updatesConsent: doc?.consents?.email?.granted === true,
    emailListSyncPending: doc?.emailListSyncPending === true,
  };
}

function consentEntry(
  channel: ConsentChannel,
  granted: boolean,
  source: ConsentSource,
  at: Date,
  whatsapp?: string | null,
): ConsentEntry {
  const entry: ConsentEntry = { channel, granted, at, text: UPDATES_CONSENT_TEXT, source };
  if (channel === CONSENT_CHANNEL.whatsapp) entry.whatsapp = whatsapp ?? null;
  return entry;
}

/**
 * Only a change of mind is logged, so the log reads as a history of decisions rather than
 * a copy of every save. The first save logs both channels, ticked or not: an explicit
 * "no" is a decision worth being able to show too. The one box grants both channels.
 * WhatsApp consent covers one number, so changing the number while the box is ticked is
 * logged as a fresh decision for the new one.
 */
function consentChanges(
  existing: UserProfileDoc | null,
  input: ProfileInput,
  source: ConsentSource,
  at: Date,
): ConsentEntry[] {
  const wanted: Record<ConsentChannel, boolean> = {
    email: input.updatesConsent,
    whatsapp: input.updatesConsent,
  };
  const numberChanged = wanted.whatsapp && (existing?.whatsapp ?? null) !== input.whatsapp;
  return Object.values(CONSENT_CHANNEL)
    .filter(
      (channel) =>
        existing?.consents?.[channel]?.granted !== wanted[channel] ||
        (channel === CONSENT_CHANNEL.whatsapp && numberChanged),
    )
    .map((channel) => consentEntry(channel, wanted[channel], source, at, input.whatsapp));
}

function consentUpdate(entries: ConsentEntry[]): {
  set: Record<string, unknown>;
  push: UpdateFilter<UserProfileDoc>["$push"] | undefined;
} {
  const set: Record<string, unknown> = {};
  for (const e of entries) set[`consents.${e.channel}`] = { granted: e.granted, at: e.at, text: e.text };
  return {
    set,
    push: entries.length > 0 ? { consentLog: { $each: entries } } : undefined,
  };
}

/**
 * `basis` is the consent the form was showing. If the stored consent differs, it changed
 * elsewhere since the form loaded (an unsubscribe link, another tab), and saving would
 * silently overwrite that decision with a stale one, so the save is refused instead.
 */
export async function saveProfile(
  user: VerifiedUser,
  input: ProfileInput,
  basis: ConsentBasis,
  source: ConsentSource,
): Promise<UserProfileDoc> {
  const col = await profiles();
  const now = new Date();
  const existing = await col.findOne({ uid: user.uid });
  if (toProfileView(existing).updatesConsent !== basis.updatesConsent) {
    throw new ConsentConflictError();
  }
  const changes = consentChanges(existing, input, source, now);
  const { set, push } = consentUpdate(changes);
  // Only a decision made here moves the Resend contact's subscription; see ContactSync.
  const emailDecision = changes.find((e) => e.channel === CONSENT_CHANNEL.email);
  if (emailDecision) set.emailListPendingUnsubscribed = !emailDecision.granted;

  const update: UpdateFilter<UserProfileDoc> = {
    $set: {
      email: user.email,
      name: input.name,
      targetExam: input.targetExam,
      targetYear: input.targetYear,
      currentStatus: input.currentStatus,
      whatsapp: input.whatsapp,
      completedAt: existing?.completedAt ?? now,
      updatedAt: now,
      // Resend holds the email list; it learns of this save after the response, or on retry.
      emailListSyncPending: true,
      ...set,
    },
    $setOnInsert: { uid: user.uid, createdAt: now },
  };
  if (push) update.$push = push;
  return upsertProfile(col, user.uid, update);
}

/** "Not now": remembered so the prompt isn't shown again. Changes nothing on an existing profile. */
export async function skipProfile(user: VerifiedUser): Promise<UserProfileDoc> {
  const now = new Date();
  return upsertProfile(await profiles(), user.uid, {
    $set: { email: user.email, updatedAt: now },
    $setOnInsert: { uid: user.uid, createdAt: now, skippedAt: now },
  });
}

/**
 * The goal the personal plan works towards. Leaves `updatedAt` alone: the email-list sync matches on it, and a goal
 * is not a contact detail. Creates the profile only if there is none (a student who never saw the prompt).
 */
export async function saveTargetPercentile(user: VerifiedUser, targetPercentile: number): Promise<void> {
  const now = new Date();
  await upsertProfile(await profiles(), user.uid, {
    $set: { targetPercentile },
    $setOnInsert: { uid: user.uid, email: user.email, createdAt: now, updatedAt: now, skippedAt: now },
  });
}

/** Moves a goal saved before it lived on the profile onto the profile, once; an existing goal there is never replaced. */
export async function adoptLegacyTarget(uid: string, targetPercentile: number): Promise<void> {
  await (await profiles()).updateOne({ uid, targetPercentile: { $exists: false } }, { $set: { targetPercentile } });
}

/**
 * Clears the pending flag after Resend has the contact. Matched on `updatedAt`, so a save
 * that landed while the sync was in flight keeps its own pending flag and is synced next.
 */
export async function markEmailListSynced(doc: UserProfileDoc): Promise<void> {
  await (await profiles()).updateOne(
    { uid: doc.uid, updatedAt: doc.updatedAt },
    { $unset: { emailListSyncPending: "", emailListPendingUnsubscribed: "" } },
  );
}

/**
 * Notes a visit for the inactive-users segment. Never creates a profile, and leaves
 * `updatedAt` alone: the email-list sync matches on it, and a visit isn't an edit.
 */
export async function touchLastSeen(uid: string): Promise<void> {
  await (await profiles()).updateOne({ uid }, { $set: { lastSeenAt: new Date() } });
}

export async function findUidByEmail(email: string): Promise<string | null> {
  const doc = await (await profiles()).findOne({ email: email.toLowerCase() }, { projection: { uid: 1 } });
  return doc?.uid ?? null;
}

/**
 * Stops all updates, email and WhatsApp: they were agreed to with one box, so one
 * unsubscribe withdraws that one decision. Withdrawing twice is harmless and logged once.
 *
 * `occurredAt` is when Resend saw the change. Webhooks can arrive late or out of order
 * (retries), so a withdrawal older than the person's latest decision on the site is
 * ignored rather than undoing it. Any subscription change still waiting to reach Resend is
 * dropped: Resend already holds the newer state.
 */
export async function withdrawUpdatesConsent(
  uid: string,
  source: ConsentSource,
  occurredAt: Date,
): Promise<void> {
  const col = await profiles();
  const existing = await col.findOne({ uid });
  if (!existing) return;
  const decidedAt = existing.consents?.email?.at;
  if (decidedAt && decidedAt > occurredAt) return;

  const now = new Date();
  const entries = Object.values(CONSENT_CHANNEL)
    .filter((channel) => existing.consents?.[channel]?.granted === true)
    .map((channel) => consentEntry(channel, false, source, now, existing.whatsapp));
  if (entries.length === 0) return;

  const { set, push } = consentUpdate(entries);
  await col.updateOne(
    { uid },
    { $set: { ...set, updatedAt: now }, $push: push, $unset: { emailListPendingUnsubscribed: "" } },
  );
}
