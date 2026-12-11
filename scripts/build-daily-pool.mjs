// build-daily-pool — builds `daily_pool`, the past-paper units the daily challenge picks from, one a day
//
// Rules are in scripts/lib/dailyPoolRules.mjs. A day is one subject in rotation (VARC, DILR, QA): an RC passage or
// four verbal-ability questions (RC two days in three), a whole DILR set, or five standalone QA questions. Units come
// from the 1990–2008 and 2017–2019 papers first; a kind short of its target for TARGET_DAYS takes the rest from 2020+.
// The order is a seeded shuffle, so a rebuild gives the same pool for the same data.
//
//   node scripts/build-daily-pool.mjs            dry run: counts, what was left out and why, the figure review list
//   node scripts/build-daily-pool.mjs --write    replaces `daily_pool`
//   --skip-2003                                  leaves out the leaked CAT 2003 paper (its keys are cracku's)
//
// Rebuilding changes which unit later days get (days already served keep theirs in `daily_quizzes`), so a rebuild
// can repeat a unit already used. Rebuild only when the rules or the allow list change.
//
// scripts/daily-pool-review.json may list { "allowQuestionIds": [...] }: questions that mention a figure with no
// image, checked by hand and fine without one.
//
// Reads MONGODB_URI and MONGODB_DATABASE from .env.local.
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib/loadEnv.mjs";
import {
  KIND,
  REASON_FIGURE,
  QA_PER_DAY,
  VA_PER_DAY,
  buildUnits,
  chunkAcrossPapers,
  interleaveVarc,
  isPreferredYear,
  seededShuffle,
} from "./lib/dailyPoolRules.mjs";

const TARGET_DAYS = 370;
const SEED = 20261211;
// Must match DAILY_POOL_COLLECTION in src/constants/dailyChallenge.ts, which reads it.
const POOL = "daily_pool";

function loadAllowList() {
  const file = path.join(process.cwd(), "scripts", "daily-pool-review.json");
  if (!fs.existsSync(file)) return new Set();
  return new Set(JSON.parse(fs.readFileSync(file, "utf8")).allowQuestionIds || []);
}

// Days each subject gets in TARGET_DAYS of rotation, and VARC's RC / verbal split (2 : 1).
function targets() {
  const days = { VARC: 0, DILR: 0, QA: 0 };
  ["VARC", "DILR", "QA"].forEach((s, i) => (days[s] = Math.ceil((TARGET_DAYS - i) / 3)));
  const rc = Math.ceil((days.VARC * 2) / 3);
  return { [KIND.rc]: rc, [KIND.va]: days.VARC - rc, [KIND.dilr]: days.DILR, [KIND.qa]: days.QA };
}

// Preferred years first, then 2020+ only as far as the target needs.
function fill(preferred, fallback, target, seed) {
  const a = seededShuffle(preferred, seed);
  if (a.length >= target) return { units: a, fromFallback: 0 };
  const b = seededShuffle(fallback, seed + 1).slice(0, target - a.length);
  return { units: a.concat(b), fromFallback: b.length };
}

const dayUnit = (kind, subject) => (day) => ({
  subject,
  kind,
  questionIds: day.map((q) => q._id),
  comprehensionId: null,
  sourceSlugs: [...new Set(day.map((q) => q.paperSlug))],
  year: Math.min(...day.map((q) => q.examYear)),
});

async function main() {
  const write = process.argv.includes("--write");
  const skip2003 = process.argv.includes("--skip-2003");
  const env = loadEnv();
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db(env.MONGODB_DATABASE);
    const questions = (
      await db
        .collection("cracku_pyq_questions")
        .find({}, {
          projection: {
            paperSlug: 1, examYear: 1, section: 1, questionNumber: 1, type: 1, text: 1, imageUrls: 1, options: 1,
            correctOptionIndex: 1, correctAnswer: 1, comprehensionId: 1, topics: 1,
          },
        })
        .toArray()
    ).filter((q) => !(skip2003 && q.paperSlug.startsWith("cat-2003")));
    const passageIds = [...new Set(questions.map((q) => q.comprehensionId).filter(Boolean).map(String))];
    const passages = await db
      .collection("cracku_pyq_comprehensions")
      .find({ _id: { $in: passageIds.map((id) => questions.find((q) => String(q.comprehensionId) === id).comprehensionId) } },
        { projection: { text: 1, imageUrls: 1 } })
      .toArray();
    const passagesById = new Map(passages.map((p) => [String(p._id), p]));

    const { units, singles, rejected } = buildUnits(questions, passagesById, { allowQuestionIds: loadAllowList() });
    const pref = (u) => isPreferredYear(u.year);
    const want = targets();

    const rc = fill(units.filter((u) => u.kind === KIND.rc && pref(u)), units.filter((u) => u.kind === KIND.rc && !pref(u)), want[KIND.rc], SEED);
    const dilr = fill(units.filter((u) => u.kind === KIND.dilr && pref(u)), units.filter((u) => u.kind === KIND.dilr && !pref(u)), want[KIND.dilr], SEED + 10);
    const days = (list, size, kind, subject, seed) => chunkAcrossPapers(seededShuffle(list, seed), size).map(dayUnit(kind, subject));
    const va = fill(
      days(singles.va.filter((q) => isPreferredYear(q.examYear)), VA_PER_DAY, KIND.va, "VARC", SEED + 20),
      days(singles.va.filter((q) => !isPreferredYear(q.examYear)), VA_PER_DAY, KIND.va, "VARC", SEED + 21),
      want[KIND.va], SEED + 22);
    const qa = fill(
      days(singles.qa.filter((q) => isPreferredYear(q.examYear)), QA_PER_DAY, KIND.qa, "QA", SEED + 30),
      days(singles.qa.filter((q) => !isPreferredYear(q.examYear)), QA_PER_DAY, KIND.qa, "QA", SEED + 31),
      want[KIND.qa], SEED + 32);

    const bySubject = {
      // At most one verbal-ability day per two RC passages, so the 2 : 1 order holds on every pass through the pool;
      // spare verbal-ability days would otherwise bunch up after the last passage.
      VARC: interleaveVarc(rc.units, va.units.slice(0, Math.floor(rc.units.length / 2))),
      DILR: dilr.units,
      QA: qa.units,
    };

    console.log(`Target: ${TARGET_DAYS} days ->`, JSON.stringify(want));
    for (const [name, r, kind] of [["RC passages", rc, KIND.rc], ["Verbal-ability days", va, KIND.va], ["DILR sets", dilr, KIND.dilr], ["QA days", qa, KIND.qa]]) {
      const short = r.units.length < want[kind] ? `  SHORT by ${want[kind] - r.units.length}` : "";
      console.log(`${name}: ${r.units.length} (target ${want[kind]}, from 2020+: ${r.fromFallback})${short}`);
    }
    console.log("Days before a subject repeats:", JSON.stringify(Object.fromEntries(Object.entries(bySubject).map(([s, u]) => [s, u.length * 3]))));

    const reasons = {};
    for (const r of rejected) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
    console.log("Left out (questions):", JSON.stringify(reasons));
    const figures = rejected.filter((r) => r.reason === REASON_FIGURE);
    if (figures.length) {
      console.log(`Figure review list (${figures.length}); add an id to scripts/daily-pool-review.json once checked:`);
      const byId = new Map(questions.map((q) => [String(q._id), q]));
      for (const f of figures) console.log(`  ${f.questionId}  ${f.paperSlug.replace("-question-paper-solved", "")} ${f.section}  ${(byId.get(f.questionId).text || "").replace(/\s+/g, " ").slice(0, 90)}`);
    }

    if (!write) {
      console.log("Dry run. Pass --write to replace daily_pool.");
      return;
    }
    const docs = Object.values(bySubject).flatMap((list) =>
      list.map((u, order) => ({ ...u, order })));
    if (docs.length === 0) throw new Error(`No units built; ${POOL} left as it was. Check the database name in .env.local.`);
    // Built aside and swapped in by rename, so a first visit of the day during a rebuild never sees a half-written
    // pool (and picks a unit by the wrong size).
    const staging = db.collection(`${POOL}_next`);
    await staging.drop().catch(() => {});
    await staging.insertMany(docs);
    await staging.createIndex({ subject: 1, order: 1 }, { unique: true });
    await staging.rename(POOL, { dropTarget: true });
    console.log(`Wrote ${docs.length} units to ${POOL}.`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
