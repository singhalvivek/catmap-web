// dailyPoolRules — which past-paper questions can make a daily challenge, and how they are grouped into one day's unit
//
// Pure functions over question and passage documents from cracku_pyq_*, so the rules can be tested without a
// database. scripts/build-daily-pool.mjs applies them and writes the result to `daily_pool`.

// A day's unit. RC passages and DILR sets are always used whole.
export const KIND = { rc: "rc", va: "va", dilr: "dilr_set", qa: "qa" };

export const SET_MIN = 3;
export const SET_MAX = 6;
export const QA_PER_DAY = 5;
export const VA_PER_DAY = 4;
// Shorter than this, a VARC "passage" is a shared instruction block (e.g. "fill in the blanks"), not an RC passage.
export const RC_MIN_PASSAGE_CHARS = 1000;
// An RC question that lost its passage link is short and talks about "the passage"; a verbal-ability question
// carries its own paragraph and is longer.
export const ORPHAN_RC_MAX_CHARS = 400;
// Every verbal-ability type CAT asks carries its own sentences or paragraph; anything shorter is a stem that lost
// its passage.
export const VA_MIN_CHARS = 200;

export const REASON_FIGURE = "mentions a figure but has no image";

// The years whose papers feed the pool first. 2020 onwards are the current pattern and the main mock papers, so
// they are drawn on only when a kind falls short of its target.
export const isPreferredYear = (year) => year <= 2008 || (year >= 2017 && year <= 2019);

// cracku's topic tags for standalone verbal ability that CAT still asks.
const VA_TOPICS = new Set(["Odd One Out", "Para Summary", "Verbal Ability", "Critical Reasoning"]);

// Verbal question types CAT no longer asks.
const OBSOLETE_VARC = [
  /\bfill in the blanks?\b/i,
  /_{3,}/,
  /\b(antonym|synonym)s?\b/i,
  /\b(opposite|similar|closest|nearest) in meaning\b/i,
  /\banalog(y|ous)\b/i,
  /\bpair of words\b/i,
  /\bgrammatical(ly)?\b/i,
  /\bincorrect (sentence|usage)\b/i,
  /\busage of the word\b/i,
  /\b(spelt|spelled|spelling)\b/i,
  /\bitalicized word\b/i,
  /\bidentify the (in)?correct sentence/i,
];
export const isObsoleteVarc = (text) => OBSOLETE_VARC.some((re) => re.test(text || ""));

// A reference to a picture. Checked on DILR and QA only: VARC instructions say "the passage below", which is not one.
const VISUAL = /\b(figure|graph|chart|diagram|pie[- ]?chart|bar[- ]?chart|following table|table (given )?(below|above)|venn diagram)\b/i;

const hasText = (s) => typeof s === "string" && s.trim().length > 0;

function imageCount(q, passage) {
  const own = (q.imageUrls || []).length + (q.options || []).reduce((n, o) => n + (o.imageUrls || []).length, 0);
  return own + ((passage && passage.imageUrls) || []).length;
}

/** Why a question can't be used, or null when it can. */
export function rejectReason(q, passage) {
  if (!hasText(q.text)) return "no question text";
  if (q.type === "tita") {
    if (q.examYear <= 2008) return "TITA in a paper that had none (scraping error)";
    if (!hasText(q.correctAnswer)) return "no answer key";
    // Grading compares numbers; a key like "1/3" or "10 to 12" would mark every right answer wrong.
    if (!Number.isFinite(Number(String(q.correctAnswer).trim()))) return "TITA key is not a number";
  } else {
    const n = (q.options || []).length;
    if (n < 4 || n > 5) return `${n} options`;
    if (!Number.isInteger(q.correctOptionIndex) || q.correctOptionIndex < 0 || q.correctOptionIndex >= n) return "no answer key";
  }
  if (q.section !== "VARC" && VISUAL.test(`${q.text} ${(passage && passage.text) || ""}`) && imageCount(q, passage) === 0) {
    return REASON_FIGURE;
  }
  return null;
}

/** A standalone VARC question that is modern verbal ability (and not an RC question cut off from its passage). */
export function isVerbalAbility(q) {
  if (q.section !== "VARC" || q.comprehensionId) return false;
  const topics = (q.topics || []).map((t) => t.name);
  if (!topics.some((t) => VA_TOPICS.has(t))) return false;
  if (isObsoleteVarc(q.text)) return false;
  if ((q.text || "").trim().length < VA_MIN_CHARS) return false;
  const refersToPassage = /\b(the|this) (passage|author)\b/i.test(q.text || "");
  return !(refersToPassage && (q.text || "").length < ORPHAN_RC_MAX_CHARS);
}

/**
 * Groups questions into candidate units. Returns { units, rejected } where each unit is
 * { subject, kind, questionIds, comprehensionId, sourceSlugs, year } and `rejected` lists
 * { questionId, paperSlug, section, reason } for the review output.
 */
export function buildUnits(questions, passagesById, { allowQuestionIds = new Set() } = {}) {
  const rejected = [];
  const ok = (q) => {
    const passage = q.comprehensionId ? passagesById.get(String(q.comprehensionId)) : null;
    let reason = rejectReason(q, passage);
    if (reason === REASON_FIGURE && allowQuestionIds.has(String(q._id))) reason = null;
    if (reason) rejected.push({ questionId: String(q._id), paperSlug: q.paperSlug, section: q.section, reason });
    return !reason;
  };
  const byQuestionNumber = (a, b) => a.questionNumber - b.questionNumber;

  // Passages: every question of a passage is checked, and the passage is used whole or not at all.
  const groups = new Map();
  for (const q of questions) {
    if (!q.comprehensionId || (q.section !== "VARC" && q.section !== "DILR")) continue;
    const key = `${q.section}:${q.comprehensionId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  const units = [];
  for (const group of groups.values()) {
    group.sort(byQuestionNumber);
    const first = group[0];
    const passage = passagesById.get(String(first.comprehensionId));
    const allOk = group.map(ok).every(Boolean);
    if (!allOk || group.length < SET_MIN || group.length > SET_MAX || !passage) continue;
    if (first.section === "VARC") {
      if ((passage.text || "").trim().length < RC_MIN_PASSAGE_CHARS) continue;
      // A cloze passage carries its blanks and "fill in" instruction in the passage, not in the questions.
      if (isObsoleteVarc(passage.text) || group.some((q) => isObsoleteVarc(q.text))) continue;
    } else if (!hasText(passage.text) && !(passage.imageUrls || []).length) continue;
    units.push({
      subject: first.section,
      kind: first.section === "VARC" ? KIND.rc : KIND.dilr,
      questionIds: group.map((q) => q._id),
      comprehensionId: first.comprehensionId,
      sourceSlugs: [first.paperSlug],
      year: first.examYear,
    });
  }

  // Standalone questions, grouped later into days: verbal ability, and QA that shares no setup with others.
  const singles = { va: [], qa: [] };
  for (const q of questions) {
    if (q.comprehensionId) continue;
    if (q.section === "QA" && ok(q)) singles.qa.push(q);
    else if (q.section === "VARC" && isVerbalAbility(q) && ok(q)) singles.va.push(q);
  }
  return { units, singles, rejected };
}

// ---- Seeded order ----

/** mulberry32: a small seeded PRNG, so the shuffle is the same on every run. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, seed) {
  const out = items.slice();
  const rand = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Chunks shuffled standalone questions into days of `size`, taking each day's questions from different papers
 * where it can, so a day isn't five questions from one 1998 paper.
 */
export function chunkAcrossPapers(questions, size) {
  const queue = questions.slice();
  const days = [];
  while (queue.length >= size) {
    const day = [];
    const papers = new Set();
    for (let i = 0; i < queue.length && day.length < size; ) {
      if (!papers.has(queue[i].paperSlug)) {
        papers.add(queue[i].paperSlug);
        day.push(queue.splice(i, 1)[0]);
      } else i++;
    }
    while (day.length < size) day.push(queue.shift());
    days.push(day);
  }
  return days;
}

/**
 * Puts VARC's RC and verbal-ability units in the repeating order RC, RC, VA, so two of every three VARC days are
 * RC. When one kind runs out, the rest of the other follows.
 */
export function interleaveVarc(rc, va) {
  const out = [];
  let r = 0;
  let v = 0;
  while (r < rc.length || v < va.length) {
    for (let k = 0; k < 2 && r < rc.length; k++) out.push(rc[r++]);
    if (v < va.length) out.push(va[v++]);
  }
  return out;
}
