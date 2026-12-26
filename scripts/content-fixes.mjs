// content-fixes.mjs — corrects the past-paper text faults content-audit found (doubled words, an OCR slip, a broken maths line, a set stored out of order); shows the changes unless run with --apply
//
//   node scripts/content-fixes.mjs           # dry run: prints every change, writes nothing
//   node scripts/content-fixes.mjs --apply   # writes them
//
// Reads MONGODB_URI and MONGODB_DATABASE from .env.local. Each fix is narrow: it matches exact text, so running it
// twice changes nothing the second time. Re-run `npm run content:audit` afterwards to confirm.
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib/loadEnv.mjs";

const APPLY = process.argv.includes("--apply");
const QUESTIONS = "cracku_pyq_questions";
const SETS = "cracku_pyq_comprehensions";

/** A small word typed twice ("has to to be", "the the number"), as the scraped explanations carry them. */
const DOUBLED = /\b(the|an|of|to|is|in)\s+\1\b/gi;
const textFixes = [
  { name: "doubled word", apply: (t) => t.replace(DOUBLED, "$1") },
  { name: "OCR slip al!I", apply: (t) => t.replace(/\bal!I\b/g, "all") },
];

/** CAT 2020 Slot 3, Q72: the explanation's angle lost its opening $$, which breaks the maths after it. */
const BROKEN_MATHS = { paperSlug: "cat-2020-slot-3-question-paper-solved", questionNumber: 72, from: "In triangle ADE, EAD=45^{0}$$", to: "In triangle ADE, $$\\angle EAD=45^{0}$$" };

/** CAT 2022 Slot 1, DILR Q25-29: the facts list was stored above the paragraph that introduces the players. */
const OUT_OF_ORDER_SET = { paperSlug: "cat-2022-slot-1-question-paper-solved", questionNumber: 25, firstParagraph: /^The following facts are known/ };

const changes = [];

function show(where, before, after) {
  const at = [...before].findIndex((ch, i) => ch !== after[i]);
  const from = Math.max(0, at - 40);
  changes.push(where);
  console.log(`\n${where}\n  - …${before.slice(from, at + 60)}…\n  + …${after.slice(from, at + 60)}…`);
}

async function fixQuestionTexts(db) {
  const col = db.collection(QUESTIONS);
  const cursor = col.find({}, { projection: { paperSlug: 1, questionNumber: 1, text: 1, options: 1, explanation: 1 } });
  for await (const q of cursor) {
    const set = {};
    const where = `${q.paperSlug} Q${q.questionNumber}`;
    const fix = (value) => textFixes.reduce((t, f) => f.apply(t), value);
    if (typeof q.text === "string" && fix(q.text) !== q.text) {
      set.text = fix(q.text);
      show(`${where} question`, q.text, set.text);
    }
    if (typeof q.explanation?.text === "string") {
      let text = fix(q.explanation.text);
      if (q.paperSlug === BROKEN_MATHS.paperSlug && q.questionNumber === BROKEN_MATHS.questionNumber) text = text.replace(BROKEN_MATHS.from, BROKEN_MATHS.to);
      if (text !== q.explanation.text) {
        set["explanation.text"] = text;
        show(`${where} explanation`, q.explanation.text, text);
      }
    }
    (q.options ?? []).forEach((o, i) => {
      if (typeof o?.text === "string" && fix(o.text) !== o.text) {
        set[`options.${i}.text`] = fix(o.text);
        show(`${where} option ${String.fromCharCode(65 + i)}`, o.text, set[`options.${i}.text`]);
      }
    });
    if (APPLY && Object.keys(set).length > 0) await col.updateOne({ _id: q._id }, { $set: set });
  }
}

async function fixSets(db) {
  const col = db.collection(SETS);
  for await (const s of col.find({}, { projection: { text: 1 } })) {
    if (typeof s.text !== "string") continue;
    const text = textFixes.reduce((t, f) => f.apply(t), s.text);
    if (text !== s.text) {
      show(`set ${s._id}`, s.text, text);
      if (APPLY) await col.updateOne({ _id: s._id }, { $set: { text } });
    }
  }
  const q = await db.collection(QUESTIONS).findOne({ paperSlug: OUT_OF_ORDER_SET.paperSlug, questionNumber: OUT_OF_ORDER_SET.questionNumber }, { projection: { comprehensionId: 1 } });
  const set = q?.comprehensionId ? await col.findOne({ _id: q.comprehensionId }, { projection: { text: 1 } }) : null;
  const paragraphs = set?.text?.split("\n") ?? [];
  const first = paragraphs.findIndex((p) => p.trim());
  const second = paragraphs.findIndex((p, i) => i > first && p.trim());
  if (first >= 0 && second > first && OUT_OF_ORDER_SET.firstParagraph.test(paragraphs[first])) {
    const reordered = [...paragraphs];
    [reordered[first], reordered[second]] = [paragraphs[second], paragraphs[first]];
    const text = reordered.join("\n");
    show(`${OUT_OF_ORDER_SET.paperSlug} set for Q${OUT_OF_ORDER_SET.questionNumber} (paragraph order)`, set.text, text);
    if (APPLY) await col.updateOne({ _id: set._id }, { $set: { text } });
  }
}

const env = loadEnv();
const client = new MongoClient(env.MONGODB_URI);
await client.connect();
try {
  const db = client.db(env.MONGODB_DATABASE);
  await fixQuestionTexts(db);
  await fixSets(db);
  console.log(`\n${changes.length} change(s) ${APPLY ? "written" : "found (dry run: run with --apply to write them)"}.`);
} finally {
  await client.close();
}
