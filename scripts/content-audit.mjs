// content-audit.mjs — read-only sweep of the question bank through the site's public pages and APIs: missing answer keys, questions that don't match their options, sets stored out of order, broken maths and garbled text
//
// Usage:  npm run dev            (or any running copy of the site)
//         npm run content:audit  (CONTENT_AUDIT_BASE=http://127.0.0.1:3100 to point elsewhere)
//
// Writes a Markdown report to .e2e/content-audit.md (git-ignored) and prints a summary. It reads only what
// students can see, so it needs no database credentials; nothing is changed.
import { mkdirSync, writeFileSync } from "node:fs";
import { PRACTICE_SUBJECTS } from "../src/constants/practiceChapters.ts";
import { PYQ_PAPERS } from "../src/constants/pyqPapers.ts";

const BASE = process.env.CONTENT_AUDIT_BASE ?? "http://localhost:3000";
const OUT = ".e2e/content-audit.md";
const CONCURRENCY = 6;
const RC_LIMIT = 400;
const SNIPPET = 90;

/** Text that reads like a scraping or OCR fault, not English. */
const GARBLE = [
  { name: "letter!letter (OCR)", re: /[a-z]![A-Za-z]/ },
  { name: "replacement character", re: /�/ },
  { name: "mojibake", re: /â€|Ã[\u0080-¿]|Â[ -¿]/ },
  { name: "literal NaN", re: /\bNaN\b/ },
  // Not "a a": an option letter A runs into option text "A ..." once the page is read as text.
  { name: "doubled word", re: /\b(the|an|of|to|is|and|in)\s+\1\b/i },
];
const FIVE_SENTENCES = /five (jumbled )?sentences|labelled 1, 2, 3, 4 and 5/i;
/** A set that opens with its facts list instead of its introduction has had its paragraphs stored out of order. */
const LIST_FIRST = /^\s*(the following (facts|information|conditions|observations)|additional information|further,? it is (also )?known)/i;

const findings = [];
const add = (kind, where, detail) => findings.push({ kind, where, detail });

async function get(path, as = "json") {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${res.status}`);
      return as === "json" ? await res.json() : await res.text();
    } catch (err) {
      if (attempt === 2) {
        add("fetch failed", path, String(err));
        return null;
      }
    }
  }
}

async function pool(items, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length > 0) await fn(queue.shift());
  }));
}

const snippet = (text, re) => {
  const i = text.search(re);
  return text.slice(Math.max(0, i - 30), i + SNIPPET).replace(/\s+/g, " ").trim();
};

function scanText(where, text) {
  if (typeof text !== "string" || !text) return;
  for (const g of GARBLE) if (g.re.test(text)) add(`garbled text: ${g.name}`, where, snippet(text, g.re));
  if (((text.match(/\$\$/g) ?? []).length) % 2 === 1) add("unbalanced $$ maths", where, snippet(text, /\$\$/));
}

const stripHtml = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

// ---- Practice: single questions (Quant and VARC chapters) ----
async function auditSingles() {
  const chapters = PRACTICE_SUBJECTS.filter((s) => s.section !== "DILR").flatMap((s) =>
    s.topics.flatMap((t) => t.chapters.filter((c) => c.slug !== "reading-comprehensions").map((c) => ({ section: s.section, topic: s.section === "VARC" ? c.name : t.name, chapter: c.name })))
  );
  let count = 0;
  await pool(chapters, async ({ section, topic, chapter }) => {
    const qs = (await get(`/api/practice/questions?section=${encodeURIComponent(section)}&topic=${encodeURIComponent(topic)}&chapter=${encodeURIComponent(chapter)}`)) ?? [];
    if (qs.length === 0) add("chapter returned no questions", `${section} / ${chapter}`, "");
    for (const q of qs) {
      count += 1;
      const where = `${section} / ${chapter} · Q${q.question_number}`;
      const optionKeys = Object.keys(q.options ?? {});
      scanText(where, q.question);
      for (const k of optionKeys) scanText(`${where} option ${k}`, q.options[k]);
      if (FIVE_SENTENCES.test(q.question) && q.question_type === "mcq" && optionKeys.length < 5) {
        add("question doesn't match its options", where, `asks about five numbered sentences, offers ${optionKeys.length} lettered options`);
      }
      const sol = await get(`/api/practice/questions/${q._id}/solution`);
      if (!sol) continue;
      if (!sol.correct_answer && !sol.correct_text) add("missing answer key", where, "");
      else if (q.question_type === "mcq" && sol.correct_answer && !optionKeys.includes(String(sol.correct_answer).trim())) {
        add("answer key not among the options", where, `key "${sol.correct_answer}", options ${optionKeys.join(",")}`);
      }
      scanText(`${where} explanation`, sol.explanation);
    }
  });
  return count;
}

// ---- Practice: reading passages ----
async function auditPassages() {
  let passages = 0;
  const numbers = Array.from({ length: RC_LIMIT }, (_, i) => i + 1);
  await pool(numbers, async (n) => {
    const rc = await get(`/api/practice/rcs/${n}`);
    if (!rc) return;
    passages += 1;
    const where = `RC ${n}`;
    scanText(where, (rc.passage_paragraphs ?? []).join(" "));
    for (const q of rc.questions ?? []) {
      scanText(`${where} · Q${q.number}`, q.question);
      for (const [k, v] of Object.entries(q.options ?? {})) scanText(`${where} · Q${q.number} option ${k}`, v);
      const sol = await get(`/api/practice/rcs/${n}/solution/${q.number}`);
      if (sol && !sol.correct_answer) add("missing answer key", `${where} · Q${q.number}`, "");
      if (sol) scanText(`${where} · Q${q.number} explanation`, sol.explanation);
    }
  });
  return passages;
}

// ---- Practice: DILR sets ----
async function auditSets() {
  const chapters = PRACTICE_SUBJECTS.filter((s) => s.section === "DILR").flatMap((s) => s.topics.flatMap((t) => t.chapters.map((c) => c.name)));
  let sets = 0;
  await pool(chapters, async (chapter) => {
    const list = (await get(`/api/practice/dilr?chapter=${encodeURIComponent(chapter)}`)) ?? [];
    for (const set of list) {
      sets += 1;
      const n = set.set_number;
      const where = `DILR ${chapter} set ${n}`;
      scanText(where, set.passage);
      for (const q of set.questions ?? []) scanText(`${where} · Q${q.number}`, q.question);
      const sol = await get(`/api/practice/dilr/${n}/solution?chapter=${encodeURIComponent(chapter)}`);
      if (sol) {
        scanText(`${where} solution`, sol.solution_text);
        const answers = sol.answers ?? {};
        for (const q of set.questions ?? []) {
          const key = Array.isArray(answers) ? answers.find((a) => a.number === q.number)?.correct_answer : answers[q.number];
          if (key === undefined || key === null || key === "") add("missing answer key", `${where} · Q${q.number}`, "");
        }
      }
    }
  });
  return sets;
}

// ---- Past papers: questions and options (API), explanations (the paper page) ----
const seenSets = new Set();

async function auditPapers() {
  await pool(PYQ_PAPERS, async ({ slug }) => {
    const paper = await get(`/api/pyq/${slug}`);
    for (const section of paper?.sections ?? []) {
      for (const q of section.questions ?? []) {
        const where = `${slug} · ${section.name} Q${q.questionNumber}`;
        scanText(where, q.text);
        (q.options ?? []).forEach((o, i) => scanText(`${where} option ${String.fromCharCode(65 + i)}`, o.text));
        const set = q.comprehension;
        if (set?.text && !seenSets.has(set.id)) {
          seenSets.add(set.id);
          scanText(`${where} passage/set`, set.text);
          const paragraphs = set.text.split(/\n+/).filter((x) => x.trim());
          if (paragraphs.length > 1 && LIST_FIRST.test(paragraphs[0])) add("set paragraphs out of order", where, paragraphs[0].slice(0, SNIPPET));
        }
      }
    }
    // Explanations are not in the API; the paper page shows each one under its question.
    const page = await get(`/cat-prep/pyq/${slug}`, "text");
    const body = page?.split("<body")[1] ?? "";
    for (const chunk of stripHtml(body).replace(/\s+/g, " ").split(/(?=Question \d+ )/)) {
      const n = /^Question (\d+)/.exec(chunk)?.[1];
      const explanation = n ? chunk.split("Answer and explanation")[1] : undefined;
      if (explanation) scanText(`${slug} · Q${n} explanation`, explanation);
    }
  });
}

const started = Date.now();
console.log(`[content-audit] reading ${BASE} …`);
const singles = await auditSingles();
const passages = await auditPassages();
const sets = await auditSets();
await auditPapers();

const byKind = new Map();
for (const f of findings) byKind.set(f.kind, [...(byKind.get(f.kind) ?? []), f]);
const lines = [
  `# Content audit`,
  ``,
  `Read from ${BASE} on ${new Date().toISOString().slice(0, 10)}: ${singles} practice questions, ${passages} reading passages, ${sets} DILR sets, ${PYQ_PAPERS.length} past papers. ${findings.length} findings.`,
  ``,
];
for (const [kind, list] of [...byKind].sort((a, b) => b[1].length - a[1].length)) {
  lines.push(`## ${kind} (${list.length})`, "");
  for (const f of list) lines.push(`- ${f.where}${f.detail ? `: ${f.detail}` : ""}`);
  lines.push("");
}
mkdirSync(".e2e", { recursive: true });
writeFileSync(OUT, lines.join("\n"));
console.log(`[content-audit] ${findings.length} findings in ${Math.round((Date.now() - started) / 1000)}s → ${OUT}`);
for (const [kind, list] of byKind) console.log(`  ${list.length.toString().padStart(4)}  ${kind}`);
