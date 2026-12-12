// email-inactive-segment — fills the Resend segment "Inactive N+ days" with opted-in students who have gone quiet
//
// The work is in scripts/lib/inactiveSync.mjs (shared with POST /api/admin/email/inactive-segment), the rules in
// scripts/lib/inactiveRules.mjs. Last active is the newest of a site visit (user_profiles.lastSeenAt), a Daily
// Challenge, a past-paper mock or a PYQ practice session, or profile setup if nothing since. Only people who ticked the
// updates box are considered. Each run mirrors: newly inactive people are added, anyone who came back or withdrew is
// removed, so the segment is right at the moment a broadcast goes to it.
//
//   node scripts/email-inactive-segment.mjs                dry run, 14 days
//   node scripts/email-inactive-segment.mjs --days 30      dry run, 30 days
//   node scripts/email-inactive-segment.mjs --write        creates/updates the segment in Resend
//
// Reads MONGODB_URI, MONGODB_DATABASE and RESEND_API_KEY (Full access) from .env.local.
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib/loadEnv.mjs";
import { maskEmail } from "./lib/inactiveRules.mjs";
import { syncInactiveSegment } from "./lib/inactiveSync.mjs";

const DEFAULT_DAYS = 14;

function parseArgs(argv) {
  const write = argv.includes("--write");
  const i = argv.indexOf("--days");
  const days = i >= 0 ? Number(argv[i + 1]) : DEFAULT_DAYS;
  if (!Number.isInteger(days) || days < 0) throw new Error("--days must be a whole number, 0 or more");
  return { write, days };
}

async function main() {
  const { write, days } = parseArgs(process.argv.slice(2));
  const env = loadEnv();
  const client = await new MongoClient(env.MONGODB_URI).connect();
  try {
    const r = await syncInactiveSegment({ db: client.db(env.MONGODB_DATABASE), apiKey: env.RESEND_API_KEY, days, write });
    console.log(`${r.profiles} profiles; ${r.inactive} opted in and inactive for ${days}+ days`);
    console.log(`Segment "${r.segmentName}": ${r.segmentId ? `${r.current} before` : "does not exist yet"}`);
    console.log(`  add ${r.add.length}: ${r.add.map(maskEmail).join(", ") || "-"}`);
    console.log(`  remove ${r.remove.length}: ${r.remove.map(maskEmail).join(", ") || "-"}`);
    console.log(
      write
        ? `Done: "${r.segmentName}" now has ${r.members} members. Send the broadcast to it.`
        : "Dry run: nothing changed. Re-run with --write to apply.",
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
