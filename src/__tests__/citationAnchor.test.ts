// citationAnchor.test — every topic, subtopic and paper anchor stays in word range, has four FAQs and quotes repo figures
import { describe, it, expect, vi } from "vitest";
import data from "../app/cat-prep/data.json";
import type { Node } from "../app/cat-prep/models/node";
import { PYQ_PAPERS } from "../constants/pyqPapers";
import { PYQ_TOPICS } from "../constants/pyqTopics";
import weightage from "../app/cat-prep/topicWeightage.json";

// nodeMetadata pulls in the env config, which needs every Firebase variable; only toSlug is used here.
vi.mock("../app/cat-prep/lib/nodeMetadata", () => ({
  toSlug: (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
}));
const { OVERVIEW_MAX_WORDS, OVERVIEW_MIN_WORDS, buildPyqAnchor, buildSubtopicAnchor, buildTopicAnchor, wordCount } =
  await import("../lib/citationAnchor");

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
    expect(a.faqs).toHaveLength(weightage.nodes[s.id as unknown as keyof typeof weightage.nodes] ? 5 : 4);
  });
});

describe("topic anchors", () => {
  it.each(topics.map((t) => [t.title, t] as const))("%s has 4 FAQs and a plausible overview", (_t, t) => {
    const a = buildTopicAnchor(t);
    expect(a.faqs).toHaveLength(weightage.nodes[t.id as unknown as keyof typeof weightage.nodes] ? 5 : 4);
    expect(wordCount(a.overview)).toBeLessThanOrEqual(OVERVIEW_MAX_WORDS);
    expect(a.faqs[0].answer).toContain(`${nodes.filter((n) => n.parent_id === t.id).length} subtopic`);
  });
});

describe("topic weightage snapshot", () => {
  const years = [...new Set(PYQ_PAPERS.map((p) => p.examYear))].sort((a, b) => b - a).slice(0, 3).sort((a, b) => a - b);
  const known = new Set(PYQ_TOPICS.flatMap((t) => t.tags));

  it("covers the archive's latest three exam years and every paper in them", () => {
    expect(weightage.years).toEqual(years);
    expect(weightage.papers).toBe(PYQ_PAPERS.filter((p) => years.includes(p.examYear)).length);
  });

  it("maps only real nodes to tags the topic catalog knows", () => {
    for (const [id, w] of Object.entries(weightage.nodes)) {
      expect(nodes.some((n) => n.id === Number(id))).toBe(true);
      for (const tag of w.tags) expect(known.has(tag)).toBe(true);
    }
  });

  it("never reports more tagged questions than the section holds", () => {
    const totals = weightage.sectionQuestions as Record<string, number>;
    for (const w of Object.values(weightage.nodes)) expect(w.questions).toBeLessThanOrEqual(totals[w.section]);
  });

  it("states the Algebra count and range in its FAQ", () => {
    const algebra = topics.find((t) => t.title === "Algebra")!;
    const faq = buildTopicAnchor(algebra).faqs[1];
    const w = weightage.nodes["5" as keyof typeof weightage.nodes];
    expect(faq.question).toBe("How often does Algebra appear in CAT?");
    expect(faq.answer).toContain(`${w.questions} of the ${weightage.sectionQuestions.QA} Quant questions`);
    expect(faq.answer).toContain(`${weightage.years[0]} to ${weightage.years[2]}`);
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
