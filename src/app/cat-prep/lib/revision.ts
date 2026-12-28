// revision — reads the P019 revision notes and question links on the server, and answers lookups over them
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type {
  QuestionConcept,
  RevisionRule,
  RuleAskedIn,
  RuleLink,
  SubtopicRevision,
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
 * Read with fs, not imported. The six groups are written separately, and a static import of a
 * file that is not there yet fails the build; here a missing file is a group with no notes.
 * The learning and paper pages are prerendered, so for them this runs at build time. Pages
 * rendered on request (topic sets, mock and daily reviews) get the files through
 * outputFileTracingIncludes in next.config.
 */

export type RevisionData = { notes: SubtopicRevision[]; concepts: QuestionConcept[] };

function readJsonArray<T>(file: string): T[] {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T[]) : [];
}

function groupFiles(root: string, folder: string): string[] {
  return REVISION_GROUPS.map((group) => path.join(root, folder, `${group}.json`));
}

/** Every group's notes and question links under `root`. A group whose file is absent adds nothing. */
export function readRevisionData(root: string): RevisionData {
  return {
    notes: groupFiles(root, REVISION_NOTES_FOLDER).flatMap((f) => readJsonArray<SubtopicRevision>(f)),
    concepts: groupFiles(root, REVISION_CONCEPTS_FOLDER).flatMap((f) => readJsonArray<QuestionConcept>(f)),
  };
}

export type Revision = {
  revisionForSubtopic(subtopicId: number): SubtopicRevision | undefined;
  ruleById(ruleId: string): RevisionRule | undefined;
  /** The rules a question leans on, most important first; empty for a question with no link. */
  conceptsForQuestion(questionId: string): RevisionRule[];
  /** Every question that used the rule, newest paper first. */
  askedIn(ruleId: string): RuleAskedIn[];
  /** The question's rules as "Concept behind" shows them, each linked to its notes. */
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

  function linkedRules(questionId: string): { rule: RevisionRule; subtopicId: number }[] {
    return (byQuestion.get(questionId)?.rules ?? []).flatMap((id) => {
      const entry = rules.get(id);
      return entry ? [entry] : [];
    });
  }

  return {
    revisionForSubtopic: (subtopicId) => bySubtopic.get(subtopicId),
    ruleById: (ruleId) => rules.get(ruleId)?.rule,
    conceptsForQuestion: (questionId) => linkedRules(questionId).map((entry) => entry.rule),
    askedIn: (ruleId) => asked.get(ruleId) ?? [],
    ruleLinksForQuestion: (questionId) =>
      linkedRules(questionId).flatMap(({ rule, subtopicId }) => {
        const page = syllabusNodeHref(subtopicId);
        if (!page) return [];
        const short = rule.formula && rule.formula.length <= CONCEPT_FORMULA_MAX_CHARS;
        const link: RuleLink = { id: rule.id, title: rule.title, body: rule.body, href: `${page}#${ruleAnchorId(rule.id)}` };
        return [short ? { ...link, formula: rule.formula } : link];
      }),
  };
}

// Read once per server process: the files only change with a new build.
let loaded: Revision | null = null;
function revision(): Revision {
  loaded ??= buildRevision(readRevisionData(path.join(process.cwd(), REVISION_DIR)));
  return loaded;
}

export function revisionForSubtopic(subtopicId: number): SubtopicRevision | undefined {
  return revision().revisionForSubtopic(subtopicId);
}

export function ruleById(ruleId: string): RevisionRule | undefined {
  return revision().ruleById(ruleId);
}

export function conceptsForQuestion(questionId: string): RevisionRule[] {
  return revision().conceptsForQuestion(questionId);
}

export function askedIn(ruleId: string): RuleAskedIn[] {
  return revision().askedIn(ruleId);
}

export function ruleLinksForQuestion(questionId: string): RuleLink[] {
  return revision().ruleLinksForQuestion(questionId);
}
