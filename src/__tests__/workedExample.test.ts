// workedExample.test — a topic's worked example comes from older papers when it can, whole for a set or passage, and the same every time
import { describe, expect, it } from "vitest";
import type { PyqQuestionPlace } from "@/app/cat-prep/models/pyq";
import { WORKED_EXAMPLE_SINGLES, pickWorkedExample, topicsWithExample } from "@/lib/workedExample";

const ARRANGEMENT = "cat-lr-arrangement-questions";
const RC = "cat-reading-comprehension-questions";
const PERCENTAGES = "cat-percentages-questions";
const PAPER_2025 = "cat-2025-slot-1-question-paper-solved";
const PAPER_2022 = "cat-2022-slot-1-question-paper-solved";
const PAPER_2021 = "cat-2021-slot-2-question-paper-solved";
const AVOID = [2025, 2024, 2023];

let nextId = 0;
function place(over: Partial<PyqQuestionPlace> & Pick<PyqQuestionPlace, "paperSlug" | "questionNumber">): PyqQuestionPlace {
  nextId += 1;
  return {
    id: `q${nextId}`,
    examYear: Number(over.paperSlug.slice(4, 8)),
    section: "QA",
    type: "mcq",
    comprehensionId: null,
    tagSlugs: [],
    explained: true,
    ...over,
  };
}

const dilr = (paperSlug: string, questionNumber: number, comprehensionId: string, tagSlugs = [ARRANGEMENT]) =>
  place({ paperSlug, questionNumber, comprehensionId, section: "DILR", tagSlugs });

describe("pickWorkedExample", () => {
  it("takes the whole DILR set from the newest paper outside the plan's test years", () => {
    const places = [
      dilr(PAPER_2025, 30, "recent"),
      dilr(PAPER_2021, 22, "older"),
      dilr(PAPER_2022, 25, "set"),
      // A question of the same set filed under another topic still belongs to the set.
      dilr(PAPER_2022, 26, "set", ["cat-lr-games-and-tournaments-questions"]),
      dilr(PAPER_2022, 27, "set"),
      dilr(PAPER_2022, 28, "next-set"),
    ];
    const picked = pickWorkedExample(places, "arrangements", AVOID);
    expect(picked.map((p) => [p.paperSlug, p.questionNumber])).toEqual([
      [PAPER_2022, 25],
      [PAPER_2022, 26],
      [PAPER_2022, 27],
    ]);
  });

  it("takes one whole passage for Reading Comprehension", () => {
    const rc = (questionNumber: number, comprehensionId: string) =>
      place({ paperSlug: PAPER_2022, questionNumber, comprehensionId, section: "VARC", tagSlugs: [RC] });
    const picked = pickWorkedExample([rc(5, "p2"), rc(1, "p1"), rc(2, "p1"), rc(6, "p2")], "reading-comprehension", AVOID);
    expect(picked.map((p) => p.questionNumber)).toEqual([1, 2]);
  });

  it("takes the first few single questions in paper order", () => {
    const pct = (paperSlug: string, questionNumber: number) => place({ paperSlug, questionNumber, tagSlugs: [PERCENTAGES] });
    const places = [pct(PAPER_2021, 70), pct(PAPER_2022, 80), pct(PAPER_2025, 66), pct(PAPER_2022, 69), pct(PAPER_2021, 75)];
    const picked = pickWorkedExample(places, "percentages", AVOID);
    expect(picked).toHaveLength(WORKED_EXAMPLE_SINGLES);
    expect(picked.map((p) => [p.paperSlug, p.questionNumber])).toEqual([
      [PAPER_2022, 69],
      [PAPER_2022, 80],
      [PAPER_2021, 70],
    ]);
  });

  it("never takes an example from the plan's test years, even when the topic has nothing older", () => {
    const places = [dilr(PAPER_2025, 30, "recent")];
    expect(pickWorkedExample(places, "arrangements", AVOID)).toEqual([]);
    expect(topicsWithExample(places, AVOID).has("arrangements")).toBe(false);
    expect(topicsWithExample([dilr(PAPER_2021, 70, "old")], AVOID).has("arrangements")).toBe(true);
  });

  it("skips questions with no explanation, and gives nothing for a topic with none", () => {
    const places = [place({ paperSlug: PAPER_2022, questionNumber: 70, tagSlugs: [PERCENTAGES], explained: false })];
    expect(pickWorkedExample(places, "percentages", AVOID)).toEqual([]);
    expect(pickWorkedExample(places, "arrangements", AVOID)).toEqual([]);
  });

  it("does not depend on the order the places come in", () => {
    const places = [dilr(PAPER_2022, 27, "set"), dilr(PAPER_2021, 22, "older"), dilr(PAPER_2022, 25, "set")];
    const once = pickWorkedExample(places, "arrangements", AVOID).map((p) => p.id);
    expect(pickWorkedExample([...places].reverse(), "arrangements", AVOID).map((p) => p.id)).toEqual(once);
  });
});
