// citationAnchor.test — every topic, subtopic, paper and past-paper-topic anchor stays in word range, has its FAQs and quotes the figures it is given
import { describe, it, expect, vi } from "vitest";
import data from "../app/cat-prep/data.json";
import type { Node } from "../app/cat-prep/models/node";
import { PYQ_PAPERS } from "../constants/pyqPapers";
import { NODE_WEIGHTAGE, SECTION_QUESTIONS, WEIGHTAGE_PAPERS, WEIGHTAGE_YEARS } from "../constants/topicWeightage";

// nodeMetadata pulls in the env config, which needs every Firebase variable; only toSlug is used here.
vi.mock("../app/cat-prep/lib/nodeMetadata", () => ({
  toSlug: (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
}));
const {
  OVERVIEW_MAX_WORDS,
  OVERVIEW_MIN_WORDS,
  buildPyqAnchor,
  buildPyqTopicAnchor,
  buildSubtopicAnchor,
  buildTopicAnchor,
  buildWeightageAnchor,
  wordCount,
} = await import("../lib/citationAnchor");

const nodes = data as Node[];
const topics = nodes.filter((n) => n.type === "TOPIC");
const subtopics = nodes.filter((n) => n.type === "SUBTOPIC");

describe("subtopic anchors", () => {
  it.each(subtopics.map((s) => [s.title, s] as const))("%s overview is 40-60 words with 4 FAQs", (_t, s) => {
    const topic = nodes.find((n) => n.id === s.parent_id)!;
    const a = buildSubtopicAnchor(s, topic);
    const words = wordCount(a.overview);
    expect(words).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
    expect(words).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.faqs).toHaveLength(NODE_WEIGHTAGE[s.id] ? 5 : 4);
  });
});

describe("topic anchors", () => {
  it.each(topics.map((t) => [t.title, t] as const))("%s has 4 FAQs and a plausible overview", (_t, t) => {
    const a = buildTopicAnchor(t);
    expect(a.faqs).toHaveLength(NODE_WEIGHTAGE[t.id] ? 5 : 4);
    expect(wordCount(a.overview)).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.faqs[0].answer).toContain(`${nodes.filter((n) => n.parent_id === t.id).length} subtopic`);
  });
});

describe("topic weightage counts", () => {
  const years = [...new Set(PYQ_PAPERS.map((p) => p.examYear))].sort((a, b) => b - a).slice(0, 3).sort((a, b) => a - b);

  it("covers the archive's latest three exam years and every paper in them", () => {
    expect([...WEIGHTAGE_YEARS]).toEqual(years);
    expect(WEIGHTAGE_PAPERS).toBe(PYQ_PAPERS.filter((p) => years.includes(p.examYear)).length);
  });

  it("maps only real nodes and never exceeds the section total", () => {
    for (const [id, w] of Object.entries(NODE_WEIGHTAGE)) {
      expect(nodes.some((n) => n.id === Number(id))).toBe(true);
      expect(w.questions).toBeLessThanOrEqual(SECTION_QUESTIONS[w.section]);
    }
  });

  it("states the Algebra count and range in its FAQ", () => {
    const algebra = topics.find((t) => t.title === "Algebra")!;
    const faq = buildTopicAnchor(algebra).faqs[1];
    expect(faq.question).toBe("How often does Algebra appear in CAT?");
    expect(faq.answer).toContain(`${NODE_WEIGHTAGE[algebra.id].questions} of the ${SECTION_QUESTIONS.QA} Quant questions`);
    expect(faq.answer).toContain(`${WEIGHTAGE_YEARS[0]} to ${WEIGHTAGE_YEARS[2]}`);
  });
});

describe("past-paper anchor", () => {
  const a = buildPyqAnchor({
    searchName: "CAT 2024 Slot 2",
    sections: [
      { name: "VARC", questionCount: 24 },
      { name: "DILR", questionCount: 22 },
      { name: "QA", questionCount: 22 },
    ],
  });

  it("is in word range and sums the section counts", () => {
    const words = wordCount(a.overview);
    expect(words).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
    expect(words).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.overview).toContain("68 questions");
  });

  it("states the archive size and the missing years", () => {
    const answer = a.faqs[2].answer;
    expect(answer).toContain(`${PYQ_PAPERS.length} official past papers`);
    expect(answer).toContain("1992 to 1995 and 2009 to 2016");
  });

  it("never says the timed mock needs no account", () => {
    expect(a.overview).toContain("after signing in");
  });
});

describe("weightage anchor", () => {
  const sections = [
    { label: "Quant", questions: SECTION_QUESTIONS.QA, topics: [{ name: "All Algebra", questions: 79 }, { name: "All Arithmetic", questions: 70 }, { name: "All Geometry", questions: 25 }] },
    { label: "DILR", questions: SECTION_QUESTIONS.DILR, topics: [{ name: "Puzzles", questions: 35 }, { name: "Tables", questions: 28 }, { name: "Arrangements", questions: 18 }] },
    { label: "VARC", questions: SECTION_QUESTIONS.VARC, topics: [{ name: "Reading Comprehension", questions: 144 }, { name: "All Verbal Ability", questions: 72 }, { name: "Para Summary", questions: 21 }] },
  ];
  const a = buildWeightageAnchor({ years: WEIGHTAGE_YEARS, papers: WEIGHTAGE_PAPERS, sections });

  it("is in word range and states each section total from SECTION_QUESTIONS", () => {
    const words = wordCount(a.overview);
    expect(words).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
    expect(words).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.overview).toContain(`Quant had ${SECTION_QUESTIONS.QA} questions, DILR ${SECTION_QUESTIONS.DILR} and VARC ${SECTION_QUESTIONS.VARC}`);
    expect(a.overview).toContain(`${WEIGHTAGE_PAPERS} CAT papers from ${WEIGHTAGE_YEARS[0]} to ${WEIGHTAGE_YEARS[2]}`);
  });

  it("names the heaviest topic of each section with its count", () => {
    expect(a.overview).toContain("All Algebra (79) in Quant, Puzzles (35) in DILR and Reading Comprehension (144) in VARC");
  });

  it("has four FAQs, derives the per-paper rate and makes no prediction", () => {
    expect(a.faqs).toHaveLength(4);
    expect(a.faqs[2].answer).toContain(`about ${Math.round(144 / WEIGHTAGE_PAPERS)} a paper`);
    expect(a.faqs[3].answer.startsWith("No.")).toBe(true);
  });
});

describe("past-paper topic anchor", () => {
  const slots = (...counts: number[]) => counts.map((count, i) => ({ examSlot: i + 1, count }));
  const years = [
    { year: 2025, total: 6, papers: slots(2, 3, 1) },
    { year: 2024, total: 9, papers: slots(3, 3, 3) },
    { year: 2018, total: 0, papers: slots(0, 0) },
  ];
  const input = { name: "Time, Speed & Distance", exam: "CAT" as const, years, links: [] };

  it("is in word range and answers first with the span, the rate and the latest papers", () => {
    const a = buildPyqTopicAnchor(input);
    const words = wordCount(a.overview);
    expect(words).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
    expect(words).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.overview).toContain("15 questions on Time, Speed & Distance in its 6 papers from 2024 to 2025, about 3 a paper");
    expect(a.overview).toContain("The 2025 papers had 6 (Slot 1: 2, Slot 2: 3, Slot 3: 1)");
  });

  it("names the years with the most and fewest questions", () => {
    const answer = buildPyqTopicAnchor(input).faqs[1].answer;
    expect(answer).toContain("2024 had the most: 9 questions across its 3 papers.");
    expect(answer).toContain("2025 had the fewest: 6 questions across its 3 papers.");
  });

  it("has three FAQs alone and a fourth against its umbrella", () => {
    expect(buildPyqTopicAnchor(input).faqs).toHaveLength(3);
    const withParent = buildPyqTopicAnchor({ ...input, parent: { name: "Arithmetic", total: 60 } });
    expect(withParent.faqs).toHaveLength(4);
    expect(withParent.faqs[2].answer).toContain("15 of the 60 Arithmetic questions");
    expect(withParent.faqs[2].answer).toContain("about 25%");
  });

  it("ranks an umbrella's topics by their questions", () => {
    const a = buildPyqTopicAnchor({
      ...input,
      name: "Arithmetic",
      children: [
        { name: "Percentages", total: 4 },
        { name: "Time & Work", total: 9 },
        { name: "Averages", total: 2 },
        { name: "Interest", total: 7 },
      ],
    });
    expect(a.faqs[2].answer).toContain("Time & Work (9), Interest (7) and Percentages (4)");
  });

  it("speaks of XAT's one paper a year and promises its answer and explanation", () => {
    const one = (count: number) => [{ examSlot: null, count }];
    const a = buildPyqTopicAnchor({
      name: "Critical Reasoning",
      exam: "XAT",
      years: [
        { year: 2026, total: 4, papers: one(4) },
        { year: 2025, total: 6, papers: one(6) },
        { year: 2024, total: 3, papers: one(3) },
      ],
      links: [],
    });
    const words = wordCount(a.overview);
    expect(words).toBeGreaterThanOrEqual(OVERVIEW_MIN_WORDS);
    expect(words).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.heading).toBe("Critical Reasoning in XAT at a glance");
    expect(a.overview).toContain("XAT asked 13 questions on Critical Reasoning in its 3 papers from 2024 to 2026");
    expect(a.overview).toContain("The 2026 paper had 4.");
    expect(a.overview).toContain("with its answer and explanation folded under it");
    expect(a.faqs[0].question).toBe("How many Critical Reasoning questions come in XAT?");
    expect(a.faqs[1].answer).toContain("2025 had the most: 6 questions.");
    expect(a.faqs[1].answer).toContain("2024 had the fewest: 3 questions.");
    expect(a.faqs[1].answer).not.toContain("slots");
  });
});
