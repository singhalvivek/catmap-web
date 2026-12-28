// revision.test — P019 notes: lookups over the fixtures, and integrity checks over the fixtures and every real group file present
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import data from "../app/cat-prep/data.json";
import type { Node } from "../app/cat-prep/models/node";
import type { PyqSection } from "../app/cat-prep/models/pyq";
import {
  askedIn,
  buildRevision,
  conceptsForQuestion,
  readRevisionData,
  revisionForSubtopic,
  ruleById,
  type RevisionData,
} from "../app/cat-prep/lib/revision";
import {
  askedInDescription,
  askedInHref,
  askedInLabel,
  displayTex,
  inlineTex,
  ruleAnchorId,
  splitVisible,
} from "../app/cat-prep/lib/revisionPresentation";
import { PYQ_PAPERS } from "../constants/pyqPapers";
import {
  REVISION_CONCEPTS_FOLDER,
  REVISION_DIR,
  REVISION_FIRST_YEAR,
  REVISION_GROUPS,
  REVISION_LAST_YEAR,
  REVISION_NOTES_FOLDER,
} from "../constants/revision";

const FIXTURE_ROOT = fileURLToPath(new URL("./fixtures/revision", import.meta.url));
const fixtures = readRevisionData(FIXTURE_ROOT);
const REAL_ROOT = path.join(process.cwd(), REVISION_DIR);
const real = readRevisionData(REAL_ROOT);
const allGroupsWritten = REVISION_GROUPS.every((group) =>
  [REVISION_NOTES_FOLDER, REVISION_CONCEPTS_FOLDER].every((folder) => existsSync(path.join(REAL_ROOT, folder, `${group}.json`)))
);

const SECTIONS: readonly PyqSection[] = ["VARC", "DILR", "QA"];
const subtopicIds = new Set((data as Node[]).filter((n) => n.type === "SUBTOPIC").map((n) => n.id));
const papersBySlug = new Map(PYQ_PAPERS.map((p) => [p.slug, p]));

function duplicates<T>(values: T[]): T[] {
  return values.filter((v, i) => values.indexOf(v) !== i);
}

/** Every broken promise of the contract in models/revision.ts, as readable lines; empty when the data is sound. */
function integrityProblems({ notes, concepts }: RevisionData): string[] {
  const problems: string[] = [];
  const ruleIds = notes.flatMap((n) => n.rules.map((r) => r.id));
  const known = new Set(ruleIds);

  for (const id of duplicates(notes.map((n) => n.subtopicId))) problems.push(`subtopic ${id} has notes twice`);
  for (const id of duplicates(ruleIds)) problems.push(`rule id ${id} is used twice`);
  for (const note of notes) {
    if (!subtopicIds.has(note.subtopicId)) problems.push(`subtopic ${note.subtopicId} is not a subtopic in data.json`);
    if (!note.summary.trim()) problems.push(`subtopic ${note.subtopicId} has no summary`);
    for (const rule of note.rules) {
      if (!rule.id.startsWith(`${note.subtopicId}-`)) problems.push(`rule ${rule.id} does not start with ${note.subtopicId}-`);
      if (!rule.title.trim() || !rule.body.trim()) problems.push(`rule ${rule.id} lacks a title or body`);
      for (const text of [rule.title, rule.body, rule.example, rule.trap]) {
        if (text && /[$\\]/.test(text)) problems.push(`rule ${rule.id} has TeX outside its formula`);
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
    if (!SECTIONS.includes(concept.section)) problems.push(`question ${concept.q} has section ${concept.section}`);
    if (!Number.isInteger(concept.n) || concept.n < 1) problems.push(`question ${concept.q} has number ${concept.n}`);
    if (concept.rules.length < 1 || concept.rules.length > 3) problems.push(`question ${concept.q} has ${concept.rules.length} rules`);
    for (const id of concept.rules) if (!known.has(id)) problems.push(`question ${concept.q} links missing rule ${id}`);
  }
  return problems;
}

describe("revision integrity", () => {
  it("holds for the fixtures", () => {
    expect(integrityProblems(fixtures)).toEqual([]);
  });

  it("holds for the real group files present, with the fixtures' absent groups tolerated", () => {
    expect(fixtures.notes.length).toBeGreaterThan(0);
    expect(integrityProblems(real)).toEqual([]);
  });

  // The merge gate (P019 acceptance), checked only once every group's files exist.
  it.skipIf(!allGroupsWritten)("gives every subtopic notes with 3–14 rules", () => {
    const missing = [...subtopicIds].filter((id) => !real.notes.some((n) => n.subtopicId === id));
    expect(missing).toEqual([]);
    const outOfRange = real.notes.filter((n) => n.rules.length < 3 || n.rules.length > 14).map((n) => n.subtopicId);
    expect(outOfRange).toEqual([]);
  });

  it("catches a duplicate rule id, a missing rule and an unknown paper", () => {
    const broken: RevisionData = {
      notes: [...fixtures.notes, { subtopicId: 17, summary: "s", rules: [{ id: "16-successive-change", title: "t", body: "b" }] }],
      concepts: [{ q: "x", paper: "cat-1800-question-paper-solved", n: 1, section: "QA", rules: ["16-nope"] }],
    };
    const problems = integrityProblems(broken).join("\n");
    expect(problems).toContain("rule id 16-successive-change is used twice");
    expect(problems).toContain("links missing rule 16-nope");
    expect(problems).toContain("unknown paper cat-1800-question-paper-solved");
  });
});

describe("real-data lookups", () => {
  it("answer for every linked question and rule", () => {
    for (const concept of real.concepts) {
      expect(conceptsForQuestion(concept.q).map((r) => r.id)).toEqual(concept.rules);
      for (const id of concept.rules) {
        expect(ruleById(id)?.id).toBe(id);
        expect(askedIn(id).some((a) => a.paper === concept.paper && a.n === concept.n)).toBe(true);
      }
    }
    for (const note of real.notes) expect(revisionForSubtopic(note.subtopicId)).toEqual(note);
  });
});

describe("buildRevision", () => {
  const revision = buildRevision(fixtures);

  it("finds a subtopic's notes and a rule by id", () => {
    expect(revision.revisionForSubtopic(16)?.rules).toHaveLength(3);
    expect(revision.revisionForSubtopic(999)).toBeUndefined();
    expect(revision.ruleById("16-change-of-base")?.title).toBe("Change of base");
    expect(revision.ruleById("16-nope")).toBeUndefined();
  });

  it("gives a question's rules in their linked order, and none for an unlinked question", () => {
    expect(revision.conceptsForQuestion("65a1f0c2e4b0a1b2c3d4e502").map((r) => r.id)).toEqual([
      "16-successive-change",
      "16-change-of-base",
    ]);
    expect(revision.conceptsForQuestion("not-linked")).toEqual([]);
  });

  it("lists where a rule was asked, newest paper first and in question order within a paper", () => {
    expect(revision.askedIn("16-successive-change").map(askedInLabel)).toEqual([
      "2025 S1 Q3",
      "2025 S1 Q19",
      "2025 S2 Q7",
      "2024 S1 Q12",
      "2023 S3 Q15",
      "2021 S2 Q9",
      "2020 S3 Q21",
      "2019 S2 Q4",
    ]);
    expect(revision.askedIn("18-markup-discount")).toEqual([]);
  });

  it("links each concept to its rule's anchor on the learning page, with only a short formula", () => {
    const links = revision.ruleLinksForQuestion("65a1f0c2e4b0a1b2c3d4e502");
    expect(links.map((l) => l.href)).toEqual([
      "/cat-prep/arithmetic/percentages#rule-16-successive-change",
      "/cat-prep/arithmetic/percentages#rule-16-change-of-base",
    ]);
    expect(links[0].formula).toBe("a + b + \\frac{ab}{100}");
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
