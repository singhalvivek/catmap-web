// rollup-question-stats — build the `question_stats` "ours" layer from our own stored attempts.
//
// Aggregates every pyq_attempts doc: per question, how many takers attempted it, how many got it
// right, and the average time. Writes one question_stats doc per question (source: "ours") so the
// analysis engine has real peer accuracy, difficulty and benchmark time for cracku PYQ questions
// that carry none of their own. No new infra — run it on a schedule or by hand as attempts grow.
//
//   node scripts/rollup-question-stats.mjs
//
// Reads MONGODB_URI and MONGODB_DATABASE from .env.local. Difficulty bands mirror
// src/constants/analysis.ts (Easy >= 0.70, Hard < 0.40).
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

const DIFF_EASY_MIN = 0.7;
const DIFF_HARD_MAX = 0.4;
const bandFromAccuracy = (acc) => (acc >= DIFF_EASY_MIN ? "Easy" : acc < DIFF_HARD_MAX ? "Hard" : "Medium");

function loadEnv() {
  const file = path.join(process.cwd(), ".env.local");
  const env = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return env;
}

async function main() {
  const env = loadEnv();
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  const db = client.db(env.MONGODB_DATABASE);

  const attempts = await db
    .collection("pyq_attempts")
    .find({}, { projection: { "result.sections": 1 } })
    .toArray();

  // qid -> { seen, attempted, correct, timeSum }
  const agg = new Map();
  for (const a of attempts) {
    for (const section of a.result?.sections ?? []) {
      for (const [qid, r] of Object.entries(section.responses ?? {})) {
        const cur = agg.get(qid) ?? { seen: 0, attempted: 0, correct: 0, timeSum: 0 };
        cur.seen += 1;
        if (r.given !== null && r.given !== undefined) {
          cur.attempted += 1;
          cur.timeSum += r.timeSpentSeconds ?? 0;
          if (r.correct) cur.correct += 1;
        }
        agg.set(qid, cur);
      }
    }
  }

  const ops = [];
  for (const [qid, s] of agg) {
    if (s.attempted === 0) continue;
    const crowdAccuracy = s.correct / s.attempted;
    ops.push({
      updateOne: {
        filter: { _id: qid },
        update: {
          $set: {
            crowdAccuracy,
            attemptRate: s.attempted / s.seen,
            avgTimeSec: Math.round(s.timeSum / s.attempted),
            difficulty: bandFromAccuracy(crowdAccuracy),
            n: s.attempted,
            source: "ours",
            updatedAt: new Date(),
          },
        },
        upsert: true,
      },
    });
  }

  if (ops.length) await db.collection("question_stats").bulkWrite(ops);
  console.log(`Attempts read: ${attempts.length} | questions with stats written: ${ops.length}`);
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
