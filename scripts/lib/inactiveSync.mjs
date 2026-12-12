// inactiveSync — mirrors opted-in, inactive students into the Resend segment "Inactive N+ days"
//
// Shared by scripts/email-inactive-segment.mjs (run by hand) and POST /api/admin/email/inactive-segment (called by
// Charlie's Resend connector before it drafts a come-back email). Takes an open Mongo `db`, so it needs no driver of
// its own; the rules are in ./inactiveRules.mjs.
import { diffMembers, pickInactive, segmentName } from "./inactiveRules.mjs";

const RESEND = "https://api.resend.com";
// Resend allows a few requests a second per team; stay under it.
const REQUEST_GAP_MS = 600;
const PAGE_LIMIT = 100;
// Must match USER_PROFILES_COLLECTION in src/constants/userProfile.ts.
const PROFILES = "user_profiles";
// Study collections and the field each keys its user by (see src/lib/profileActivity.ts).
const ACTIVITY = [
  { collection: "quiz_attempts", userField: "userId" },
  { collection: "pyq_attempts", userField: "userId" },
  { collection: "pyq_practice_sessions", userField: "uid" },
];

const pause = () => new Promise((r) => setTimeout(r, REQUEST_GAP_MS));

function resendClient(apiKey) {
  return async function call(method, path, body) {
    await pause();
    const res = await fetch(`${RESEND}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) throw new Error(`Resend ${method} ${path} → ${res.status}: ${json.message ?? "request failed"}`);
    return json;
  };
}

/** Every page of a Resend list endpoint. */
async function listAll(call, path) {
  const items = [];
  let after = null;
  for (;;) {
    const page = await call("GET", `${path}?limit=${PAGE_LIMIT}${after ? `&after=${after}` : ""}`);
    items.push(...(page.data ?? []));
    if (!page.has_more || !page.data?.length) return items;
    after = page.data[page.data.length - 1].id;
  }
}

async function lastAttemptByUid(db) {
  const latest = new Map();
  for (const { collection, userField } of ACTIVITY) {
    const rows = await db
      .collection(collection)
      .aggregate([{ $group: { _id: `$${userField}`, last: { $max: "$createdAt" } } }])
      .toArray();
    for (const { _id, last } of rows) {
      if (!_id || !last) continue;
      const prev = latest.get(_id);
      if (!prev || new Date(last) > prev) latest.set(_id, new Date(last));
    }
  }
  return latest;
}

/**
 * Works out the change, and applies it when `write` is true. Returns the plan either way:
 * { segmentId, segmentName, profiles, inactive, current, add, remove, members }.
 * `segmentId` is null on a dry run when the segment doesn't exist yet.
 */
export async function syncInactiveSegment({ db, apiKey, days, write, now = new Date() }) {
  const call = resendClient(apiKey);
  const name = segmentName(days);

  const profiles = await db
    .collection(PROFILES)
    .find({}, { projection: { uid: 1, email: 1, consents: 1, lastSeenAt: 1, completedAt: 1, createdAt: 1 } })
    .toArray();
  const inactive = pickInactive(profiles, await lastAttemptByUid(db), now, days);

  let segment = (await listAll(call, "/segments")).find((s) => s.name === name) ?? null;
  const current = segment ? (await listAll(call, `/segments/${segment.id}/contacts`)).map((c) => c.email) : [];
  const { add, remove } = diffMembers(inactive.map((p) => p.email), current);

  if (write) {
    if (!segment) segment = await call("POST", "/segments", { name });
    for (const email of add) await call("POST", `/contacts/${encodeURIComponent(email)}/segments/${segment.id}`);
    for (const email of remove) await call("DELETE", `/contacts/${encodeURIComponent(email)}/segments/${segment.id}`);
  }

  return {
    segmentId: segment?.id ?? null,
    segmentName: name,
    profiles: profiles.length,
    inactive: inactive.length,
    current: current.length,
    add,
    remove,
    members: write ? current.length + add.length - remove.length : current.length,
  };
}
