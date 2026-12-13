// build-topic-weightage — snapshot how many CAT questions of the last three exam years carry each syllabus node's topic tags.
//
// Writes src/app/cat-prep/topicWeightage.json, which the citation-anchor FAQ reads. Re-run it
// when a new exam year is added to the past-paper archive; src/__tests__/citationAnchor.test.ts
// fails while the file's years differ from the archive's latest three.
//
//   node scripts/build-topic-weightage.mjs
//
// Reads MONGODB_URI and MONGODB_DATABASE from .env.local. Tags are Cracku topic slugs, the same
// ones src/constants/pyqTopics.ts uses. A node with no clean one-to-one tag (Modern Maths,
// Critical Reasoning, Functions, Probability, the chart subtopics) is left out on purpose.
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib/loadEnv.mjs";

const QUESTIONS_COLLECTION = "cracku_pyq_questions";
const YEARS_WINDOW = 3;
const OUTPUT = path.join("src", "app", "cat-prep", "topicWeightage.json");

// "<type>:<title>" -> Cracku tags.
const TAGS = {
  "TOPIC:Algebra": ["cat-algebra-questions"],
  "TOPIC:Arithmetic": ["cat-arithmetic-questions"],
  "TOPIC:Number System": ["cat-number-systems-questions"],
  "TOPIC:Geometry": ["cat-geometry-questions"],
  "TOPIC:Logical Reasoning": [
    "cat-lr-puzzles-questions",
    "cat-lr-arrangement-questions",
    "cat-lr-games-and-tournaments-questions",
    "cat-lr-selection-with-condition-questions",
    "cat-routes-and-networks-questions",
    "cat-quant-based-lr-questions",
  ],
  "TOPIC:Data Interpretation": [
    "cat-table-based-di-sets-questions",
    "cat-di-charts-questions",
    "cat-di-special-charts-questions",
    "cat-quant-based-di-questions",
    "cat-data-interpretation-basics-questions",
  ],
  "TOPIC:Venn Diagrams": ["cat-di-venn-diagrams-questions"],
  "SUBTOPIC:Venn Diagrams": ["cat-di-venn-diagrams-questions"],
  "TOPIC:Paragraphs": ["cat-verbal-ability-questions"],
  "TOPIC:Reading Comprehension": ["cat-reading-comprehension-questions"],
  "SUBTOPIC:Percentages": ["cat-percentages-questions"],
  "SUBTOPIC:Ratio and Proportion": ["cat-avgs-ratio-proportion-questions"],
  "SUBTOPIC:Profit and Loss": ["cat-profit-and-loss-questions"],
  "SUBTOPIC:Interest": ["cat-simple-interest-compound-interest-questions"],
  "SUBTOPIC:Mixtures and Allegations": ["cat-averages-mixtures-alligations-questions"],
  "SUBTOPIC:Work Rate and Time": ["cat-time-and-work-questions"],
  "SUBTOPIC:Distance, Time and Speed": ["cat-time-distance-work-questions", "cat-time-speed-distance-questions"],
  "SUBTOPIC:Averages": ["cat-averages-questions"],
  "SUBTOPIC:Linear Equations": ["cat-linear-equations-questions"],
  "SUBTOPIC:Quadratic Equations": ["cat-quadratic-equations-questions"],
  "SUBTOPIC:Logarithm": ["cat-logarithms-questions", "cat-logarithms-surds-indices-questions"],
  "SUBTOPIC:Arithmetic and Geometric Progression": ["cat-progressions-and-series-questions", "cat-number-series-questions"],
  "SUBTOPIC:Coordinate Geometry": ["cat-coordinate-geometry-questions"],
  "SUBTOPIC:Arrangements": ["cat-lr-arrangement-questions"],
  "SUBTOPIC:Games and Tournaments": ["cat-lr-games-and-tournaments-questions"],
  "SUBTOPIC:Maps and Networks": ["cat-routes-and-networks-questions"],
  "SUBTOPIC:Puzzles": ["cat-lr-puzzles-questions"],
  "SUBTOPIC:Tables": ["cat-table-based-di-sets-questions"],
  "SUBTOPIC:Para Summary": ["cat-para-summary-questions"],
  "SUBTOPIC:Para Odd One Out": ["cat-odd-one-out-questions"],
};

// Shown in the FAQ instead of the node title where the tag is broader than the node.
const LABELS = { "TOPIC:Paragraphs": "Verbal Ability" };

const SECTION_BY_SUBJECT_ID = { 2: "QA", 3: "DILR", 4: "VARC" };

async function main() {
  const nodes = JSON.parse(fs.readFileSync(path.join("src", "app", "cat-prep", "data.json"), "utf8"));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const subjectOf = (node) => {
    let cur = node;
    while (cur && !SECTION_BY_SUBJECT_ID[cur.id]) cur = byId.get(cur.parent_id);
    return cur ? SECTION_BY_SUBJECT_ID[cur.id] : null;
  };

  const env = loadEnv();
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  const questions = client.db(env.MONGODB_DATABASE).collection(QUESTIONS_COLLECTION);

  const years = (await questions.distinct("examYear")).sort((a, b) => b - a).slice(0, YEARS_WINDOW).sort((a, b) => a - b);
  const inWindow = { examYear: { $in: years } };
  const papers = (await questions.distinct("paperSlug", inWindow)).length;

  const sectionQuestions = {};
  for (const section of Object.values(SECTION_BY_SUBJECT_ID)) {
    sectionQuestions[section] = await questions.countDocuments({ ...inWindow, section });
  }

  const nodesOut = {};
  for (const node of nodes) {
    const tags = TAGS[`${node.type}:${node.title}`];
    if (!tags) continue;
    const section = subjectOf(node);
    const count = await questions.countDocuments({ ...inWindow, section, "topics.slug": { $in: tags } });
    const label = LABELS[`${node.type}:${node.title}`];
    nodesOut[node.id] = { section, ...(label ? { label } : {}), tags, questions: count };
  }

  const missing = Object.keys(TAGS).filter((k) => !nodes.some((n) => `${n.type}:${n.title}` === k));
  if (missing.length) throw new Error(`Mapped nodes not in data.json: ${missing.join(", ")}`);

  fs.writeFileSync(
    OUTPUT,
    `${JSON.stringify({ years, papers, sectionQuestions, nodes: nodesOut }, null, 2)}\n`
  );
  console.log(`Wrote ${OUTPUT}: years ${years.join(", ")}, ${papers} papers, ${Object.keys(nodesOut).length} nodes`);
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
