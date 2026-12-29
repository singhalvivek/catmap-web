// revision — reads the P019 revision notes and question links on the server, and answers lookups over them
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type {
  QuestionConcept,
  RevisionRule,
  RuleAskedIn,
  RuleLink,
  SubtopicRevision,
  SubtopicRevisionView,
} from "../models/revision";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import {
  CONCEPT_FORMULA_MAX_CHARS,
  REVISION_CONCEPTS_FOLDER,
  REVISION_DIR,
  REVISION_GROUPS,
  REVISION_NOTES_FOLDER,
} from "@/constants/revision";
import { PYQ_SECTION_ORDER } from "../pyq/pyqSections";
import { syllabusNodeHref } from "./nodeMetadata";
import { ruleAnchorId } from "./revisionPresentation";

/*
 * Read with fs, not imported: pyqQueries and dailyQuizQueries pull this module into many server
 * bundles (the API routes among them), and only the few pages that show notes should carry
 * their half a megabyte. The learning pages and the notes API route are prerendered, so for them this
 * runs at build time; pages rendered on request (topic sets, mock and daily reviews) get the
 * files through outputFileTracingIncludes in next.config.
 */

export type RevisionData = { notes: SubtopicRevision[]; concepts: QuestionConcept[] };

function readJsonArray<T>(file: string): T[] {
  // A missing group would otherwise build a site with its notes and "Concept behind" quietly gone.
  if (!existsSync(file)) throw new Error(`Revision notes file missing: ${file}`);
  return JSON.parse(readFileSync(file, "utf8")) as T[];
}

function groupFiles(root: string, folder: string): string[] {
  return REVISION_GROUPS.map((group) => path.join(root, folder, `${group}.json`));
}

/** Every group's notes and question links under `root`; throws if any group's file is missing. */
export function readRevisionData(root: string): RevisionData {
  return {
    notes: groupFiles(root, REVISION_NOTES_FOLDER).flatMap((f) => readJsonArray<SubtopicRevision>(f)),
    concepts: groupFiles(root, REVISION_CONCEPTS_FOLDER).flatMap((f) => readJsonArray<QuestionConcept>(f)),
  };
}

export type Revision = {
  /** A subtopic's notes with each rule's "Asked in" questions, newest paper first, and its "Also useful here" links. */
  notesView(subtopicId: number): SubtopicRevisionView | undefined;
  /** The question's rules as "Concept behind" shows them, most important first, each linked to its notes. */
  ruleLinksForQuestion(questionId: string): RuleLink[];
};

const paperBySlug = new Map(PYQ_PAPERS.map((paper, order) => [paper.slug, { paper, order }]));

// PYQ_PAPERS is newest first, so its order is the chip order; within a paper, sitting order.
function compareAskedIn(a: RuleAskedIn, b: RuleAskedIn): number {
  const byPaper = (paperBySlug.get(a.paper)?.order ?? 0) - (paperBySlug.get(b.paper)?.order ?? 0);
  if (byPaper !== 0) return byPaper;
  const bySection = PYQ_SECTION_ORDER.indexOf(a.section) - PYQ_SECTION_ORDER.indexOf(b.section);
  return bySection !== 0 ? bySection : a.n - b.n;
}

export function buildRevision({ notes, concepts }: RevisionData): Revision {
  const bySubtopic = new Map(notes.map((note) => [note.subtopicId, note]));
  const rules = new Map<string, { rule: RevisionRule; subtopicId: number }>();
  for (const note of notes) {
    for (const rule of note.rules) rules.set(rule.id, { rule, subtopicId: note.subtopicId });
  }
  const byQuestion = new Map(concepts.map((concept) => [concept.q, concept]));

  const asked = new Map<string, RuleAskedIn[]>();
  for (const { paper, section, n, rules: ruleIds } of concepts) {
    const meta = paperBySlug.get(paper)?.paper;
    if (!meta) continue;
    for (const ruleId of ruleIds) {
      const list = asked.get(ruleId) ?? [];
      list.push({ paper, year: meta.examYear, slot: meta.examSlot, section, n });
      asked.set(ruleId, list);
    }
  }
  for (const list of asked.values()) list.sort(compareAskedIn);

  function ruleLinks(ruleIds: string[]): RuleLink[] {
    return ruleIds.flatMap((id) => {
      const entry = rules.get(id);
      const page = entry && syllabusNodeHref(entry.subtopicId);
      if (!entry || !page) return [];
      const { rule } = entry;
      const short = rule.formula && rule.formula.length <= CONCEPT_FORMULA_MAX_CHARS;
      const link: RuleLink = { id: rule.id, title: rule.title, body: rule.body, href: `${page}#${ruleAnchorId(rule.id)}` };
      return [short ? { ...link, formula: rule.formula } : link];
    });
  }

  return {
    notesView: (subtopicId) => {
      const note = bySubtopic.get(subtopicId);
      if (!note) return undefined;
      const { seeAlso = [], ...rest } = note;
      return {
        ...rest,
        rules: note.rules.map((rule) => ({ ...rule, askedIn: asked.get(rule.id) ?? [] })),
        seeAlso: ruleLinks(seeAlso),
      };
    },
    ruleLinksForQuestion: (questionId) => ruleLinks(byQuestion.get(questionId)?.rules ?? []),
  };
}

// Read once per server process: the files only change with a new build.
let loaded: Revision | null = null;
function revision(): Revision {
  loaded ??= buildRevision(readRevisionData(path.join(process.cwd(), REVISION_DIR)));
  return loaded;
}

export function revisionNotesView(subtopicId: number): SubtopicRevisionView | undefined {
  return revision().notesView(subtopicId);
}

export function ruleLinksForQuestion(questionId: string): RuleLink[] {
  return revision().ruleLinksForQuestion(questionId);
}
