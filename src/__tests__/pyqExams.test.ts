// pyqExams.test — the exam dimension on past papers: the XAT list, exam-aware names, sections, section slugs, lines, redirects and the per-year XAT rules
import { describe, it, expect } from "vitest";
import {
  ALL_PYQ_PAPERS,
  PYQ_EXAM_SECTIONS,
  PYQ_PAPERS,
  PYQ_SECTION_PAGES,
  XAT_EARLIEST_YEAR,
  XAT_LATEST_YEAR,
  XAT_PAPERS,
  getPyqPaper,
  hasPyqMock,
  hasSectionPages,
  pyqPaperLabel,
  pyqPaperSearchName,
  pyqPaperTitle,
  pyqSectionBySlug,
  pyqSectionTitle,
  pyqSectionsOf,
  pyqShortSlugRedirects,
} from "../constants/pyqPapers";
import { PYQ_SECTION_SUBJECT_ID } from "../app/cat-prep/pyq/pyqSections";
import { XAT_RULES, xatExamDateLabel, xatMarkingLine, xatRulesFor } from "../constants/xatRules";
import { pyqOfficialFaq, pyqSourceLine } from "../constants/pyqSource";
import { OVERVIEW_MAX_WORDS, OVERVIEW_MIN_WORDS, buildXatPyqAnchor, wordCount } from "../lib/citationAnchor";

const XAT_2024 = getPyqPaper("xat-2024-question-paper-solved")!;
const CAT_2024_S1 = getPyqPaper("cat-2024-slot-1-question-paper-solved")!;

describe("paper lists", () => {
  it("keeps PYQ_PAPERS to CAT, so CAT counts and year ranges are unchanged", () => {
    expect(PYQ_PAPERS.every((p) => p.exam === "CAT")).toBe(true);
    expect(PYQ_PAPERS.every((p) => p.slug.startsWith("cat-"))).toBe(true);
  });

  it("lists one XAT paper a year, 2017 to 2026, newest first, with no slot", () => {
    expect(XAT_PAPERS.map((p) => p.examYear)).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017]);
    for (const p of XAT_PAPERS) {
      expect(p.exam).toBe("XAT");
      expect(p.examSlot).toBeNull();
      expect(p.slug).toBe(`xat-${p.examYear}-question-paper-solved`);
    }
    expect([XAT_EARLIEST_YEAR, XAT_LATEST_YEAR]).toEqual([2017, 2026]);
  });

  it("finds both exams' papers by slug, each slug once", () => {
    expect(XAT_2024.exam).toBe("XAT");
    expect(CAT_2024_S1.exam).toBe("CAT");
    expect(new Set(ALL_PYQ_PAPERS.map((p) => p.slug)).size).toBe(ALL_PYQ_PAPERS.length);
  });
});

describe("exam-aware names", () => {
  it("names an XAT paper by its exam", () => {
    expect(pyqPaperLabel(XAT_2024)).toBe("XAT 2024");
    expect(pyqPaperSearchName(XAT_2024)).toBe("XAT 2024");
    expect(pyqPaperTitle(XAT_2024)).toBe("XAT 2024 Question Paper with Solutions & Answer Key");
    expect(pyqSectionTitle(XAT_2024, "DM")).toBe("XAT 2024 Decision Making Questions with Solutions & Answer Key");
  });

  it("leaves CAT names as they were, with or without an exam on the paper", () => {
    expect(pyqPaperLabel(CAT_2024_S1)).toBe("CAT 2024 — Slot 1");
    expect(pyqPaperSearchName({ examYear: 2024, examSlot: 1 })).toBe("CAT 2024 Slot 1");
    expect(pyqSectionTitle(CAT_2024_S1, "QA")).toBe("CAT 2024 Slot 1 Quant (QA) Questions with Solutions & Answer Key");
  });
});

describe("sections", () => {
  it("orders each exam's sections the way it sits them", () => {
    expect(pyqSectionsOf(CAT_2024_S1)).toEqual(["VARC", "DILR", "QA"]);
    expect(pyqSectionsOf(XAT_2024)).toEqual(["VALR", "DM", "QADI"]);
    expect(pyqSectionsOf({})).toEqual(PYQ_EXAM_SECTIONS.CAT);
  });

  it("gives every XAT paper section pages, but no CAT archive paper", () => {
    expect(XAT_PAPERS.every(hasSectionPages)).toBe(true);
    expect(hasSectionPages(getPyqPaper("cat-2008-question-paper-solved")!)).toBe(false);
    expect(hasSectionPages(CAT_2024_S1)).toBe(true);
  });

  it("reads a section slug within the paper's exam only", () => {
    expect(["valr", "dm", "qadi"].map((slug) => pyqSectionBySlug("XAT", slug))).toEqual(["VALR", "DM", "QADI"]);
    expect(["varc", "dilr", "quant"].map((slug) => pyqSectionBySlug("CAT", slug))).toEqual(["VARC", "DILR", "QA"]);
    expect(pyqSectionBySlug("CAT", "dm")).toBeUndefined();
    expect(pyqSectionBySlug("XAT", "varc")).toBeUndefined();
  });

  it("keeps section slugs unique across both exams", () => {
    const slugs = Object.values(PYQ_SECTION_PAGES).map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("draws XAT's sections on the VARC, DILR and Quant lines", () => {
    expect(PYQ_SECTION_SUBJECT_ID.VALR).toBe(PYQ_SECTION_SUBJECT_ID.VARC);
    expect(PYQ_SECTION_SUBJECT_ID.DM).toBe(PYQ_SECTION_SUBJECT_ID.DILR);
    expect(PYQ_SECTION_SUBJECT_ID.QADI).toBe(PYQ_SECTION_SUBJECT_ID.QA);
  });

  it("offers the timed mock on every CAT paper and every XAT paper with its year's rules", () => {
    expect(hasPyqMock(CAT_2024_S1)).toBe(true);
    expect(XAT_PAPERS.every(hasPyqMock)).toBe(true);
    expect(hasPyqMock({ exam: "XAT", examYear: 2016 })).toBe(false);
  });
});

describe("pyqShortSlugRedirects", () => {
  const redirects = pyqShortSlugRedirects();
  const sources = new Map(redirects.map((r) => [r.source, r.destination]));

  it("sends the short XAT slug to the paper", () => {
    expect(sources.get("/cat-prep/pyq/xat-2024")).toBe("/cat-prep/pyq/xat-2024-question-paper-solved");
    expect(redirects.filter((r) => r.destination.endsWith("/xat-2024-question-paper-solved"))).toHaveLength(1);
  });

  it("keeps the CAT short slugs", () => {
    expect(sources.get("/cat-prep/pyq/cat-2024-slot-1")).toBe("/cat-prep/pyq/cat-2024-slot-1-question-paper-solved");
    expect(sources.get("/cat-prep/pyq/cat-2017-slot-2")).toBe("/cat-prep/pyq/cat-2017-shift-2-question-paper-solved");
    expect(sources.get("/cat-prep/pyq/cat-2008")).toBe("/cat-prep/pyq/cat-2008-question-paper-solved");
  });
});

describe("XAT rules", () => {
  it("has the rules for every XAT paper's year", () => {
    for (const p of XAT_PAPERS) expect(xatRulesFor(p.examYear)).toBeDefined();
    expect(Object.keys(XAT_RULES).map(Number).sort()).toEqual(XAT_PAPERS.map((p) => p.examYear).sort());
  });

  it("follows the skip penalty's changes: 12 free at −0.05 in 2017, 8 free at −0.05 in 2018, −0.10 from 2019", () => {
    expect(xatRulesFor(2017)?.marking).toMatchObject({ unansweredPenalty: -0.05, freeUnanswered: 12 });
    expect(xatRulesFor(2018)?.marking).toMatchObject({ unansweredPenalty: -0.05, freeUnanswered: 8 });
    for (let y = 2019; y <= 2026; y++) {
      expect(xatRulesFor(y)?.marking).toEqual({ correct: 1, wrong: -0.25, unansweredPenalty: -0.1, freeUnanswered: 8 });
    }
  });

  it("writes the marking and the date as the facts block shows them", () => {
    const rules = xatRulesFor(2024)!;
    expect(rules.part1Minutes).toBe(175);
    expect(xatMarkingLine(rules.marking)).toBe(
      "+1 for a right answer, −0.25 for a wrong one, −0.10 for each question left unanswered beyond 8 (counted across the three sections)"
    );
    expect(xatExamDateLabel(rules)).toBe("7 January 2024");
  });
});

describe("XAT copy", () => {
  it("says who set the paper and that General Knowledge is left out, with no claim about the answers", () => {
    const line = pyqSourceLine({ ...XAT_2024, paperSlug: XAT_2024.slug });
    expect(line).toContain("XLRI set for XAT 2024");
    expect(line).toContain("General Knowledge");
    expect(pyqOfficialFaq({ ...XAT_2024, paperSlug: XAT_2024.slug }).question).toBe("Is this the official XAT 2024 paper?");
  });

  it("promises worked explanations only once the paper has them", () => {
    const sections = [
      { name: "VALR", questionCount: 26 },
      { name: "DM", questionCount: 21 },
      { name: "QADI", questionCount: 28 },
    ];
    const keyOnly = buildXatPyqAnchor({ searchName: "XAT 2024", sections, examYear: 2024, explained: false });
    expect(keyOnly.overview).toContain("75 questions (VALR 26, DM 21, QADI 28), each with its answer key.");
    expect(keyOnly.overview).not.toContain("explanation");
    const explained = buildXatPyqAnchor({ searchName: "XAT 2024", sections, examYear: 2024, explained: true });
    expect(explained.overview).toContain("its answer key and a worked explanation");
    for (const anchor of [keyOnly, explained]) {
      expect(wordCount(anchor.overview)).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
      expect(wordCount(anchor.overview)).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    }
  });
});
