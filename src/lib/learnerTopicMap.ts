// learnerTopicMap — pure mapping from a practice set's storage key or a past-paper question's tags to its learner topic, and back to where a topic is practised
import type { PyqQuestionType, PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_TOPICS } from "@/constants/pyqTopics";
import { getPyqPaper } from "@/constants/pyqPapers";
import { PRACTICE_SUBJECTS, RC_CHAPTER_SLUG } from "@/constants/practiceChapters";
import { INCOMPLETE_PRACTICE_CHAPTERS, PRACTICE_CHAPTER_ALSO, PRACTICE_CHAPTER_TOPIC, UMBRELLA_TOPIC, UNION_UMBRELLAS } from "@/constants/learnerTopics";
import { PRACTICE_INDEX, PYQ_INDEX } from "@/constants/routes";
import { pyqTopicHref } from "./pyqTopicQuery";

/** Where a practice answer was given, recovered from the player's storage key. */
export type PracticeSet =
  | { kind: "quant"; topicSlug: string; topicName: string; chapterSlug: string; chapterName: string }
  | { kind: "varc"; chapterSlug: string; chapterName: string }
  | { kind: "varc_rc"; rcNumber: number }
  | { kind: "dilr"; chapterSlug: string; chapterName: string; setNumber: number }
  | { kind: "pyq"; paperSlug: string };

const subject = (section: "Quant" | "DILR" | "VARC") => PRACTICE_SUBJECTS.find((s) => s.section === section);

const QUANT_KEYS = new Map(
  (subject("Quant")?.topics ?? []).flatMap((t) =>
    t.chapters.map((c) => [
      `quant-${t.slug}-${c.slug}`,
      { kind: "quant" as const, topicSlug: t.slug, topicName: t.name, chapterSlug: c.slug, chapterName: c.name },
    ])
  )
);
const VARC_CHAPTERS = (subject("VARC")?.topics ?? []).flatMap((t) => t.chapters).filter((c) => c.slug !== RC_CHAPTER_SLUG);
const DILR_CHAPTERS = (subject("DILR")?.topics ?? []).flatMap((t) => t.chapters);

const RC_KEY = /^varc-rc-(\d+)$/;
const DILR_KEY = /^dilr-(.+)-(\d+)$/;

/** The players' storage keys (`quant-<topic>-<chapter>`, `varc-<chapter>`, `varc-rc-<n>`, `dilr-<chapter>-<set>`, `<paperSlug>`). */
export function parsePracticeSetKey(storageKey: string): PracticeSet | null {
  // The plan parses the same few keys for every answer in a log, many times a request.
  const cached = PARSED.get(storageKey);
  if (cached !== undefined) return cached;
  const parsed = parseUncached(storageKey);
  PARSED.set(storageKey, parsed);
  return parsed;
}

const PARSED = new Map<string, PracticeSet | null>();

function parseUncached(storageKey: string): PracticeSet | null {
  const quant = QUANT_KEYS.get(storageKey);
  if (quant) return quant;

  const rc = RC_KEY.exec(storageKey);
  if (rc) return { kind: "varc_rc", rcNumber: Number(rc[1]) };

  if (storageKey.startsWith("varc-")) {
    const chapter = VARC_CHAPTERS.find((c) => `varc-${c.slug}` === storageKey);
    return chapter ? { kind: "varc", chapterSlug: chapter.slug, chapterName: chapter.name } : null;
  }

  const dilr = DILR_KEY.exec(storageKey);
  if (dilr) {
    const chapter = DILR_CHAPTERS.find((c) => c.slug === dilr[1]);
    return chapter ? { kind: "dilr", chapterSlug: chapter.slug, chapterName: chapter.name, setNumber: Number(dilr[2]) } : null;
  }

  return getPyqPaper(storageKey) ? { kind: "pyq", paperSlug: storageKey } : null;
}

/** The storage key the players keep a percentyl chapter's answers under, from the names stored in Mongo. */
export function practiceChapterStorageKey(section: string, topicName: string, chapterName: string): string | null {
  if (section === "Quant") {
    for (const [key, set] of QUANT_KEYS) if (set.topicName === topicName && set.chapterName === chapterName) return key;
    return null;
  }
  const chapter = VARC_CHAPTERS.find((c) => c.name === chapterName);
  return section === "VARC" && chapter ? `varc-${chapter.slug}` : null;
}

/** Topics a practice set also drills besides its own (see PRACTICE_CHAPTER_ALSO); none for most sets. */
export function alsoTopicsForSet(storageKey: string): string[] {
  const set = parsePracticeSetKey(storageKey);
  if (!set || (set.kind !== "quant" && set.kind !== "varc")) return [];
  return PRACTICE_CHAPTER_ALSO[`${set.kind}/${set.chapterSlug}`] ?? [];
}

/** The learner topic a practice (non-PYQ) set drills. PYQ questions are mapped one by one from their tags. */
export function practiceSetTopic(set: PracticeSet): string | null {
  switch (set.kind) {
    case "quant":
      return PRACTICE_CHAPTER_TOPIC[`quant/${set.chapterSlug}`] ?? null;
    case "varc":
      return PRACTICE_CHAPTER_TOPIC[`varc/${set.chapterSlug}`] ?? null;
    case "varc_rc":
      return PRACTICE_CHAPTER_TOPIC[`varc/${RC_CHAPTER_SLUG}`] ?? null;
    case "dilr":
      return PRACTICE_CHAPTER_TOPIC[`dilr/${set.chapterSlug}`] ?? null;
    case "pyq":
      return null;
  }
}

const SUBTOPICS = PYQ_TOPICS.filter((t) => !(t.slug in UMBRELLA_TOPIC) && !UNION_UMBRELLAS.includes(t.slug));
const UMBRELLAS = PYQ_TOPICS.filter((t) => t.slug in UMBRELLA_TOPIC);

/**
 * A past-paper question's learner topic: the first catalogue subtopic whose tags it carries (respecting the
 * subtopic's exclusions and question type), else its group's catch-all, else null for an untagged question.
 */
export function pyqQuestionTopic(q: { section: PyqSection; type: PyqQuestionType; tagSlugs: string[] }): string | null {
  const tags = new Set(q.tagSlugs);
  const carries = (slugs: string[] | undefined) => (slugs ?? []).some((s) => tags.has(s));
  const sub = SUBTOPICS.find(
    (t) => t.section === q.section && carries(t.tags) && !carries(t.excludeTags) && (!t.type || t.type === q.type)
  );
  if (sub) return sub.slug;
  const umbrella = UMBRELLAS.find((t) => t.section === q.section && carries(t.tags));
  return umbrella ? UMBRELLA_TOPIC[umbrella.slug] : null;
}

/** A practice chapter that drills a learner topic, with the storage key its answers are kept under. */
export type TopicPracticeChapter =
  | { kind: "single"; storageKey: string; href: string; questionCount: number }
  | { kind: "rc" }
  | { kind: "dilr"; chapterSlug: string };

/** The practice chapters for a topic (its own, then shared ones), in the order the constants list them. */
export function topicPracticeChapters(topicKey: string): TopicPracticeChapter[] {
  const out: TopicPracticeChapter[] = [];
  for (const t of subject("Quant")?.topics ?? []) {
    for (const c of t.chapters) {
      const chapterKey = `quant/${c.slug}`;
      if (PRACTICE_CHAPTER_TOPIC[chapterKey] !== topicKey && !PRACTICE_CHAPTER_ALSO[chapterKey]?.includes(topicKey)) continue;
      out.push({ kind: "single", storageKey: `quant-${t.slug}-${c.slug}`, href: quantChapterHref(t.slug, c.slug), questionCount: c.questionCount });
    }
  }
  for (const c of VARC_CHAPTERS) {
    if (INCOMPLETE_PRACTICE_CHAPTERS.includes(`varc/${c.slug}`)) continue;
    if (PRACTICE_CHAPTER_TOPIC[`varc/${c.slug}`] === topicKey) {
      out.push({ kind: "single", storageKey: `varc-${c.slug}`, href: varcChapterHref(c.slug), questionCount: c.questionCount });
    }
  }
  if (PRACTICE_CHAPTER_TOPIC[`varc/${RC_CHAPTER_SLUG}`] === topicKey) out.push({ kind: "rc" });
  for (const c of DILR_CHAPTERS) {
    if (PRACTICE_CHAPTER_TOPIC[`dilr/${c.slug}`] === topicKey) out.push({ kind: "dilr", chapterSlug: c.slug });
  }
  return out;
}

const quantChapterHref = (topicSlug: string, chapterSlug: string) => `${PRACTICE_INDEX}/quant/${topicSlug}/${chapterSlug}`;
const varcChapterHref = (chapterSlug: string) => `${PRACTICE_INDEX}/varc/${chapterSlug}`;
export const rcPracticeHref = (rcNumber: number) => `${PRACTICE_INDEX}/varc/${RC_CHAPTER_SLUG}/${rcNumber}`;
export const rcStorageKey = (rcNumber: number) => `varc-rc-${rcNumber}`;
export const dilrPracticeHref = (chapterSlug: string, setNumber: number) => `${PRACTICE_INDEX}/dilr/${chapterSlug}/${setNumber}`;
export const dilrStorageKey = (chapterSlug: string, setNumber: number) => `dilr-${chapterSlug}-${setNumber}`;

/** Past-paper questions on a learner topic, or null for a catch-all topic the catalogue has no page for. */
export function learnerTopicPyqHref(topicKey: string, years: number[]): string | null {
  if (PYQ_TOPICS.some((t) => t.slug === topicKey)) return pyqTopicHref(topicKey, years);
  // A catch-all topic (Plane Geometry, Other Arithmetic) has no page of its own: its group's page holds its questions.
  const umbrella = Object.keys(UMBRELLA_TOPIC).find((slug) => UMBRELLA_TOPIC[slug] === topicKey && PYQ_TOPICS.some((t) => t.slug === slug));
  return umbrella ? pyqTopicHref(umbrella, years) : null;
}

/** Where to see a logged answer again: the practice set at that question, or the past paper. Null for a daily set. */
export function practiceSetHref(setKey: string, qNum: number | null): string | null {
  const set = parsePracticeSetKey(setKey);
  if (!set) return null;
  const q = qNum ? `?q=${qNum}` : "";
  switch (set.kind) {
    case "quant":
      return `${quantChapterHref(set.topicSlug, set.chapterSlug)}${q}`;
    case "varc":
      return `${varcChapterHref(set.chapterSlug)}${q}`;
    case "varc_rc":
      return rcPracticeHref(set.rcNumber);
    case "dilr":
      return dilrPracticeHref(set.chapterSlug, set.setNumber);
    case "pyq":
      return `${PYQ_INDEX}/${set.paperSlug}`;
  }
}

/**
 * Whether a logged answer is to a practice-bank question (or a re-try of one), whose difficulty is a band step;
 * past-paper answers carry a difficulty on the crowd scale instead.
 */
export function isPracticeQuestion(e: { source: string; setKey: string }): boolean {
  if (e.source !== "practice" && e.source !== "review") return false;
  // Practising a past paper one question at a time is still a past-paper question, on the crowd scale.
  const kind = parsePracticeSetKey(e.setKey)?.kind;
  return kind !== undefined && kind !== "pyq";
}
