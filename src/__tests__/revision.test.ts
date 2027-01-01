// revision.test — P019 notes: integrity of the real files and the fixtures, the merge gate, the notes API route, and the lookups and chips built on them
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import data from "../app/cat-prep/data.json";
import type { Node } from "../app/cat-prep/models/node";
import type { PyqSection } from "../app/cat-prep/models/pyq";
import type { QuestionConcept, SubtopicRevision } from "../app/cat-prep/models/revision";
import {
  buildRevision,
  readRevisionData,
  revisionNotesView,
  ruleLinksForQuestion,
  type RevisionData,
} from "../app/cat-prep/lib/revision";
import {
  askedInDescription,
  askedInHref,
  askedInLabel,
  displayTex,
  inlineTex,
  notesPreviewStats,
  ruleAnchorId,
  splitVisible,
} from "../app/cat-prep/lib/revisionPresentation";
import { PYQ_SECTION_SUBJECT_ID } from "../app/cat-prep/pyq/pyqSections";
import { GET as getRevisionNotes, generateStaticParams as revisionNoteParams } from "../app/api/revision/[subtopicId]/route";
import { PYQ_EXAM_SECTIONS, PYQ_PAPERS } from "../constants/pyqPapers";
import {
  REVISION_CONCEPTS_FOLDER,
  REVISION_DIR,
  REVISION_FIRST_YEAR,
  REVISION_GROUPS,
  REVISION_LAST_YEAR,
  REVISION_NOTES_FOLDER,
} from "../constants/revision";

// The fixtures hold one group only, so they are read leniently here; the real loader insists on all six.
const FIXTURE_ROOT = fileURLToPath(new URL("./fixtures/revision", import.meta.url));
function readFixtureFolder<T>(folder: string): T[] {
  const dir = path.join(FIXTURE_ROOT, folder);
  return readdirSync(dir).flatMap((file) => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T[]);
}
const fixtures: RevisionData = {
  notes: readFixtureFolder<SubtopicRevision>(REVISION_NOTES_FOLDER),
  concepts: readFixtureFolder<QuestionConcept>(REVISION_CONCEPTS_FOLDER),
};

const REAL_ROOT = path.join(process.cwd(), REVISION_DIR);
const real = readRevisionData(REAL_ROOT);

// P019 acceptance, and the length limits of the writers' brief.
const SUBTOPIC_COUNT = 61;
const LINKED_QUESTION_COUNT = 1430;
const RULES_PER_SUBTOPIC = { min: 3, max: 16 };
const MAX_CHARS = { title: 70, body: 600, example: 600, trap: 300, summary: 260 };

// Each idea lives in one subtopic, so Quant and DILR share rules both ways: a DILR set leans on
// Quant's averages and percentages, a Quant question on DILR's extremes, 2×2 tables and Venn
// counting. VARC never shares with either; a link across that line is a mistake.
const SHARED_SECTIONS: readonly (readonly PyqSection[])[] = [["QA", "DILR"]];

const allNodes = data as Node[];
const nodeById = new Map(allNodes.map((n) => [n.id, n]));
const subtopicIds = new Set(allNodes.filter((n) => n.type === "SUBTOPIC").map((n) => n.id));
const papersBySlug = new Map(PYQ_PAPERS.map((p) => [p.slug, p]));

function subjectOf(nodeId: number): number | undefined {
  let node = nodeById.get(nodeId);
  while (node && node.type !== "SUBJECT") node = node.parent_id === null ? undefined : nodeById.get(node.parent_id);
  return node?.id;
}

function duplicates<T>(values: T[]): T[] {
  return values.filter((v, i) => values.indexOf(v) !== i);
}

/** Every broken promise of the contract in models/revision.ts, as readable lines; empty when the data is sound. */
function integrityProblems({ notes, concepts }: RevisionData): string[] {
  const problems: string[] = [];
  const subtopicOfRule = new Map(notes.flatMap((n) => n.rules.map((r) => [r.id, n.subtopicId] as const)));
  const ruleIds = notes.flatMap((n) => n.rules.map((r) => r.id));

  for (const id of duplicates(notes.map((n) => n.subtopicId))) problems.push(`subtopic ${id} has notes twice`);
  for (const id of duplicates(ruleIds)) problems.push(`rule id ${id} is used twice`);
  for (const note of notes) {
    if (!subtopicIds.has(note.subtopicId)) problems.push(`subtopic ${note.subtopicId} is not a subtopic in data.json`);
    if (!note.summary.trim()) problems.push(`subtopic ${note.subtopicId} has no summary`);
    if (note.summary.length > MAX_CHARS.summary) problems.push(`subtopic ${note.subtopicId} summary is over ${MAX_CHARS.summary} characters`);
    for (const id of note.seeAlso ?? []) {
      const home = subtopicOfRule.get(id);
      if (home === undefined) problems.push(`subtopic ${note.subtopicId} sees also missing rule ${id}`);
      else if (home === note.subtopicId) problems.push(`subtopic ${note.subtopicId} sees also its own rule ${id}`);
    }
    for (const rule of note.rules) {
      if (!rule.id.startsWith(`${note.subtopicId}-`)) problems.push(`rule ${rule.id} does not start with ${note.subtopicId}-`);
      if (!rule.title.trim() || !rule.body.trim()) problems.push(`rule ${rule.id} lacks a title or body`);
      const fields = { title: rule.title, body: rule.body, example: rule.example, trap: rule.trap };
      for (const [field, text] of Object.entries(fields)) {
        if (!text) continue;
        if (/[$\\]/.test(text)) problems.push(`rule ${rule.id} has TeX in its ${field}`);
        const max = MAX_CHARS[field as keyof typeof fields];
        if (text.length > max) problems.push(`rule ${rule.id} ${field} is over ${max} characters`);
      }
    }
  }

  for (const q of duplicates(concepts.map((c) => c.q))) problems.push(`question ${q} is linked twice`);
  for (const concept of concepts) {
    const paper = papersBySlug.get(concept.paper);
    if (!paper) problems.push(`question ${concept.q} names unknown paper ${concept.paper}`);
    else if (paper.examYear < REVISION_FIRST_YEAR || paper.examYear > REVISION_LAST_YEAR) {
      problems.push(`question ${concept.q} is from ${paper.examYear}, outside the notes' years`);
    }
    if (!PYQ_EXAM_SECTIONS.CAT.includes(concept.section)) problems.push(`question ${concept.q} has section ${concept.section}`);
    if (!Number.isInteger(concept.n) || concept.n < 1) problems.push(`question ${concept.q} has number ${concept.n}`);
    if (concept.rules.length < 1 || concept.rules.length > 3) problems.push(`question ${concept.q} has ${concept.rules.length} rules`);
    for (const id of duplicates(concept.rules)) problems.push(`question ${concept.q} links rule ${id} twice`);
    for (const id of concept.rules) {
      const subtopicId = subtopicOfRule.get(id);
      if (subtopicId === undefined) {
        problems.push(`question ${concept.q} links missing rule ${id}`);
        continue;
      }
      const ruleSection = PYQ_EXAM_SECTIONS.CAT.find((section) => PYQ_SECTION_SUBJECT_ID[section] === subjectOf(subtopicId));
      const sameSection = ruleSection === concept.section;
      const shared = SHARED_SECTIONS.some((group) => group.includes(concept.section) && ruleSection !== undefined && group.includes(ruleSection));
      if (!sameSection && !shared) {
        problems.push(`${concept.section} question ${concept.paper} Q${concept.n} links ${id}, from another section`);
      }
    }
  }
  return problems;
}

describe("revision integrity", () => {
  it("holds for the fixtures", () => {
    expect(integrityProblems(fixtures)).toEqual([]);
  });

  it("holds for the real files", () => {
    expect(real.notes.length).toBeGreaterThan(0);
    expect(integrityProblems(real)).toEqual([]);
  });

  it("catches duplicates, missing rules, unknown papers, cross-section links and bad see-alsos", () => {
    const broken: RevisionData = {
      notes: [
        ...fixtures.notes,
        { subtopicId: 17, summary: "s", rules: [{ id: "16-successive-change", title: "t", body: "b" }], seeAlso: ["17-nope"] },
        { subtopicId: 45, summary: "s", rules: [{ id: "45-grid", title: "t", body: "b" }], seeAlso: ["45-grid"] },
      ],
      concepts: [
        { q: "x", paper: "cat-1800-question-paper-solved", n: 1, section: "QA", rules: ["16-nope"] },
        { q: "y", paper: PYQ_PAPERS[0].slug, n: 2, section: "VARC", rules: ["16-change-of-base", "16-change-of-base"] },
      ],
    };
    const problems = integrityProblems(broken).join("\n");
    expect(problems).toContain("rule id 16-successive-change is used twice");
    expect(problems).toContain("links missing rule 16-nope");
    expect(problems).toContain("unknown paper cat-1800-question-paper-solved");
    expect(problems).toContain("question y links rule 16-change-of-base twice");
    expect(problems).toContain("links 16-change-of-base, from another section");
    expect(problems).toContain("sees also missing rule 17-nope");
    expect(problems).toContain("sees also its own rule 45-grid");
  });
});

describe("merge gate", () => {
  it("has all twelve group files", () => {
    const missing = REVISION_GROUPS.flatMap((group) =>
      [REVISION_NOTES_FOLDER, REVISION_CONCEPTS_FOLDER]
        .map((folder) => path.join(REAL_ROOT, folder, `${group}.json`))
        .filter((file) => !existsSync(file))
    );
    expect(missing).toEqual([]);
  });

  it("refuses to load with a group file missing, naming the file", () => {
    expect(() => readRevisionData(FIXTURE_ROOT)).toThrow(/Revision notes file missing: .*qa-algebra\.json/);
  });

  it(`gives all ${SUBTOPIC_COUNT} subtopics notes with ${RULES_PER_SUBTOPIC.min}–${RULES_PER_SUBTOPIC.max} rules`, () => {
    expect(subtopicIds.size).toBe(SUBTOPIC_COUNT);
    expect([...subtopicIds].filter((id) => !real.notes.some((n) => n.subtopicId === id))).toEqual([]);
    const outOfRange = real.notes.filter(
      (n) => n.rules.length < RULES_PER_SUBTOPIC.min || n.rules.length > RULES_PER_SUBTOPIC.max
    );
    expect(outOfRange.map((n) => `${n.subtopicId}: ${n.rules.length}`)).toEqual([]);
  });

  it(`links all ${LINKED_QUESTION_COUNT} questions`, () => {
    expect(real.concepts).toHaveLength(LINKED_QUESTION_COUNT);
  });
});

describe("real-data lookups", () => {
  it("render every subtopic's rules, with each rule's asked-in questions and see-also links", () => {
    for (const note of real.notes) {
      const view = revisionNotesView(note.subtopicId);
      expect(view?.rules.map((r) => r.id)).toEqual(note.rules.map((r) => r.id));
      expect(view?.seeAlso.map((l) => l.id)).toEqual(note.seeAlso ?? []);
    }
    const askedByRule = new Map(
      real.notes.flatMap((n) => revisionNotesView(n.subtopicId)?.rules.map((r) => [r.id, r.askedIn] as const) ?? [])
    );
    for (const concept of real.concepts) {
      expect(ruleLinksForQuestion(concept.q).map((l) => l.id)).toEqual(concept.rules);
      for (const id of concept.rules) {
        expect(askedByRule.get(id)?.some((a) => a.paper === concept.paper && a.n === concept.n)).toBe(true);
      }
    }
  });
});

describe("notes API route", () => {
  const call = (subtopicId: string) =>
    getRevisionNotes(new Request("http://localhost"), { params: Promise.resolve({ subtopicId }) });

  it("prerenders one file per subtopic", () => {
    expect(revisionNoteParams()).toHaveLength(SUBTOPIC_COUNT);
  });

  it("serves a subtopic's notes with asked-in questions, and 404 for an id with none", async () => {
    const response = await call("16");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(revisionNotesView(16));
    expect((await call("1")).status).toBe(404);
  });
});

describe("buildRevision", () => {
  const revision = buildRevision(fixtures);

  it("gives a subtopic's notes with asked-in questions, newest paper first and in question order within a paper", () => {
    const view = revision.notesView(16);
    expect(view?.rules.map((r) => r.id)).toEqual(["16-successive-change", "16-change-of-base", "16-fraction-equivalents"]);
    expect(view?.rules[0].askedIn.map(askedInLabel)).toEqual([
      "2025 S1 Q3",
      "2025 S1 Q19",
      "2025 S2 Q7",
      "2024 S1 Q12",
      "2023 S3 Q15",
      "2021 S2 Q9",
      "2020 S3 Q21",
      "2019 S2 Q4",
    ]);
    expect(revision.notesView(18)?.rules[0].askedIn).toEqual([]);
    expect(revision.notesView(999)).toBeUndefined();
  });

  it("resolves see-also ids to links on the other subtopic's page", () => {
    expect(revision.notesView(18)?.seeAlso.map((l) => l.href)).toEqual([
      "/cat-prep/arithmetic/percentages#rule-16-successive-change",
    ]);
    expect(revision.notesView(16)?.seeAlso).toEqual([]);
  });

  it("links a question's rules in their linked order to their anchors, with only a short formula", () => {
    const links = revision.ruleLinksForQuestion("65a1f0c2e4b0a1b2c3d4e502");
    expect(links.map((l) => l.href)).toEqual([
      "/cat-prep/arithmetic/percentages#rule-16-successive-change",
      "/cat-prep/arithmetic/percentages#rule-16-change-of-base",
    ]);
    expect(links[0].formula).toBe("a + b + \\frac{ab}{100}");
    expect(revision.ruleLinksForQuestion("not-linked")).toEqual([]);
  });

  it("leaves a long formula out of the concept link", () => {
    const revisionWithLongLink = buildRevision({
      notes: fixtures.notes,
      concepts: [{ q: "q1", paper: PYQ_PAPERS[0].slug, n: 1, section: "QA", rules: ["18-markup-discount"] }],
    });
    const [link] = revisionWithLongLink.ruleLinksForQuestion("q1");
    expect(link.href).toBe("/cat-prep/arithmetic/profit-and-loss#rule-18-markup-discount");
    expect("formula" in link).toBe(false);
  });
});

describe("revision presentation", () => {
  const asked = { paper: "cat-2024-slot-1-question-paper-solved", year: 2024, slot: 1, section: "QA" as const, n: 12 };

  it("labels and links a chip to the question's anchor on its paper page", () => {
    expect(askedInLabel(asked)).toBe("2024 S1 Q12");
    expect(askedInLabel({ ...asked, slot: null })).toBe("2024 Q12");
    expect(askedInDescription(asked)).toBe("CAT 2024 Slot 1, QA question 12");
    expect(askedInHref(asked)).toBe("/cat-prep/pyq/cat-2024-slot-1-question-paper-solved#q-qa-12");
    expect(askedInHref({ ...asked, section: "DILR", n: 3 })).toBe(
      "/cat-prep/pyq/cat-2024-slot-1-question-paper-solved#q-dilr-3"
    );
  });

  it("counts a subtopic's rules and the distinct questions they were asked in", () => {
    const rule = (id: string, askedIn: (typeof asked)[]) => ({ id, title: id, body: id, askedIn });
    const notes = {
      subtopicId: 16,
      summary: "",
      seeAlso: [],
      rules: [rule("a", [asked, { ...asked, n: 13 }]), rule("b", [asked]), rule("c", [])],
    };
    expect(notesPreviewStats(notes)).toEqual({ rules: 3, questions: 2 });
  });

  it("shows the first chips and folds the rest", () => {
    expect(splitVisible([1, 2, 3, 4, 5, 6, 7, 8], 6)).toEqual({ shown: [1, 2, 3, 4, 5, 6], folded: [7, 8] });
    expect(splitVisible([1, 2], 6)).toEqual({ shown: [1, 2], folded: [] });
  });

  it("builds rule anchors and wraps TeX for MathJax", () => {
    expect(ruleAnchorId("16-successive-change")).toBe("rule-16-successive-change");
    expect(displayTex("x^2")).toBe("\\[x^2\\]");
    expect(inlineTex("x^2")).toBe("$x^2$");
  });
});
