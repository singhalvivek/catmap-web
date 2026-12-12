// email-inactive-segment — fills the Resend segment "Inactive N+ days" with opted-in students who have gone quiet
//
// Rules are in scripts/lib/inactiveRules.mjs. Last active is the newest of a site visit (user_profiles.lastSeenAt),
// a Daily Challenge, a past-paper mock or a PYQ practice session, or profile setup if nothing since. Only people who
// ticked the updates box are considered. Each run mirrors: newly inactive people are added, anyone who came back or
// withdrew is removed, so the segment is right at the moment a broadcast goes to it.
//
//   node scripts/email-inactive-segment.mjs                dry run, 14 days
//   node scripts/email-inactive-segment.mjs --days 30      dry run, 30 days
//   node scripts/email-inactive-segment.mjs --write        creates/updates the segment in Resend
//
// Reads MONGODB_URI, MONGODB_DATABASE and RESEND_API_KEY (Full access) from .env.local.
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib/loadEnv.mjs";
import { diffMembers, maskEmail, pickInactive, segmentName } from "./lib/inactiveRules.mjs";

const DEFAULT_DAYS = 14;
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

function parseArgs(argv) {
  const write = argv.includes("--write");
  const i = argv.indexOf("--days");
  const days = i >= 0 ? Number(argv[i + 1]) : DEFAULT_DAYS;
  if (!Number.isInteger(days) || days < 0) throw new Error("--days must be a whole number, 0 or more");
  return { write, days };
}

const pause = () => new Promise((r) => setTimeout(r, REQUEST_GAP_MS));

function resendClient(key) {
  return async function call(method, path, body) {
    await pause();
    const res = await fetch(`${RESEND}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) throw new Error(`Resend ${method} ${path} → ${res.status}: ${json.message ?? text}`);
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

async function main() {
  const { write, days } = parseArgs(process.argv.slice(2));
  const env = loadEnv();
  const call = resendClient(env.RESEND_API_KEY);
  const name = segmentName(days);

  const client = await new MongoClient(env.MONGODB_URI).connect();
  let inactive;
  try {
    const db = client.db(env.MONGODB_DATABASE);
    const profiles = await db
      .collection(PROFILES)
      .find({}, { projection: { uid: 1, email: 1, consents: 1, lastSeenAt: 1, completedAt: 1, createdAt: 1 } })
      .toArray();
    inactive = pickInactive(profiles, await lastAttemptByUid(db), new Date(), days);
    console.log(`${profiles.length} profiles; ${inactive.length} opted in and inactive for ${days}+ days`);
  } finally {
    await client.close();
  }

  const segments = await listAll(call, "/segments");
  let segment = segments.find((s) => s.name === name);
  const current = segment ? (await listAll(call, `/segments/${segment.id}/contacts`)).map((c) => c.email) : [];
  const { add, remove } = diffMembers(inactive.map((p) => p.email), current);

  console.log(`Segment "${name}": ${segment ? `${current.length} now` : "does not exist yet"}`);
  console.log(`  add ${add.length}: ${add.map(maskEmail).join(", ") || "-"}`);
  console.log(`  remove ${remove.length}: ${remove.map(maskEmail).join(", ") || "-"}`);

  if (!write) {
    console.log("Dry run: nothing changed. Re-run with --write to apply.");
    return;
  }

  if (!segment) {
    segment = await call("POST", "/segments", { name });
    console.log(`Created segment "${name}"`);
  }
  for (const email of add) {
    await call("POST", `/contacts/${encodeURIComponent(email)}/segments/${segment.id}`);
  }
  for (const email of remove) {
    await call("DELETE", `/contacts/${encodeURIComponent(email)}/segments/${segment.id}`);
  }
  console.log(`Done: "${name}" now has ${current.length + add.length - remove.length} members. Send the broadcast to it.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
