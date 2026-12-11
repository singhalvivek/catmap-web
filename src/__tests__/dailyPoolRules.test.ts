// dailyPoolRules.test — which past-paper questions make daily challenge units, and how they are grouped
import { describe, it, expect } from "vitest";
import {
  KIND,
  buildUnits,
  chunkAcrossPapers,
  interleaveVarc,
  isObsoleteVarc,
  isVerbalAbility,
  rejectReason,
  seededShuffle,
} from "../../scripts/lib/dailyPoolRules.mjs";

type Q = Record<string, unknown> & { _id: string; section: string; questionNumber: number };

let next = 0;
function q(over: Partial<Q> = {}): Q {
  next++;
  return {
    _id: `q${next}`,
    paperSlug: "cat-2004-question-paper-solved",
    examYear: 2004,
    section: "QA",
    questionNumber: next,
    type: "mcq",
    text: "If x + 2 = 5, what is x?",
    imageUrls: [],
    options: [0, 1, 2, 3].map((i) => ({ index: i, text: String(i), imageUrls: [] })),
    correctOptionIndex: 3,
    comprehensionId: null,
    topics: [],
    ...over,
  };
}
const longPassage = "The argument runs as follows. ".repeat(60);

describe("rejectReason", () => {
  it("accepts a complete question", () => {
    expect(rejectReason(q(), null)).toBeNull();
  });

  it("rejects missing text, a missing key, and TITA in a pre-2009 paper", () => {
    expect(rejectReason(q({ text: " " }), null)).toBe("no question text");
    expect(rejectReason(q({ correctOptionIndex: null }), null)).toBe("no answer key");
    expect(rejectReason(q({ correctOptionIndex: 4 }), null)).toBe("no answer key");
    expect(rejectReason(q({ type: "tita", correctAnswer: "5" }), null)).toMatch(/scraping error/);
    expect(rejectReason(q({ type: "tita", examYear: 2018, correctAnswer: "5" }), null)).toBeNull();
    expect(rejectReason(q({ type: "tita", examYear: 2018, correctAnswer: "1/3" }), null)).toMatch(/not a number/);
    expect(rejectReason(q({ type: "tita", examYear: 2018, correctAnswer: "10 to 12" }), null)).toMatch(/not a number/);
  });

  it("accepts five options (2005-2008 papers)", () => {
    const five = [0, 1, 2, 3, 4].map((i) => ({ index: i, text: String(i), imageUrls: [] }));
    expect(rejectReason(q({ options: five, correctOptionIndex: 4 }), null)).toBeNull();
  });

  it("rejects a DILR or QA figure reference with no image anywhere, but not in VARC", () => {
    expect(rejectReason(q({ text: "Refer to the graph below." }), null)).toMatch(/figure/);
    expect(rejectReason(q({ text: "Refer to the graph below.", imageUrls: ["a.png"] }), null)).toBeNull();
    expect(rejectReason(q({ text: "Refer to the graph." }), { text: "", imageUrls: ["g.png"] })).toBeNull();
    expect(rejectReason(q({ section: "VARC", text: "The passage below is followed by a table of contents." }), null)).toBeNull();
  });
});

describe("verbal ability", () => {
  it("knows the question types CAT no longer asks", () => {
    expect(isObsoleteVarc("Fill in the blanks with the most appropriate word.")).toBe(true);
    expect(isObsoleteVarc("Choose the option in which the usage of the word is incorrect.")).toBe(true);
    expect(isObsoleteVarc("Arrange the sentences in a logical order.")).toBe(false);
  });

  it("takes tagged standalone verbal ability, not orphaned RC questions or old types", () => {
    const tag = (name: string) => [{ slug: name, name }];
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Para Summary"), text: longPassage }))).toBe(true);
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Verbal Ability"), text: "What does the author imply in the passage?" }))).toBe(false);
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Verbal Ability"), text: "Fill in the blank: ___" }))).toBe(false);
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Venn Diagrams (DI)"), text: longPassage }))).toBe(false);
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Odd One Out"), comprehensionId: "c1" }))).toBe(false);
    expect(isVerbalAbility(q({ section: "VARC", topics: tag("Verbal Ability"), text: "Which of these is most likely true?" }))).toBe(false);
  });
});

describe("buildUnits", () => {
  it("uses an RC passage whole, and never its questions alone", () => {
    const rc = [1, 2, 3, 4].map(() => q({ section: "VARC", comprehensionId: "rc1", text: "According to the passage, why?" }));
    const { units, singles } = buildUnits(rc, new Map([["rc1", { text: longPassage, imageUrls: [] }]]));
    expect(units).toHaveLength(1);
    expect(units[0]).toMatchObject({ subject: "VARC", kind: KIND.rc, comprehensionId: "rc1" });
    expect(units[0].questionIds).toEqual(rc.map((x) => x._id));
    expect(singles.va).toHaveLength(0);
  });

  it("drops a whole passage when it is too long, too short, an instruction block, or has one bad question", () => {
    const passages = new Map([
      ["long", { text: longPassage, imageUrls: [] }],
      ["block", { text: "Directions: fill in the blanks.", imageUrls: [] }],
      ["bad", { text: longPassage, imageUrls: [] }],
    ]);
    const tooLong = [1, 2, 3, 4, 5, 6, 7].map(() => q({ section: "VARC", comprehensionId: "long" }));
    const block = [1, 2, 3].map(() => q({ section: "VARC", comprehensionId: "block" }));
    const bad = [q({ section: "VARC", comprehensionId: "bad" }), q({ section: "VARC", comprehensionId: "bad" }), q({ section: "VARC", comprehensionId: "bad", text: "" })];
    expect(buildUnits([...tooLong, ...block, ...bad], passages).units).toHaveLength(0);
  });

  it("drops a fill-in-the-blanks passage even when its questions only say which blank", () => {
    const cloze = [1, 2, 3, 4].map((n) => q({ section: "VARC", comprehensionId: "cloze", text: `Blank ${n}` }));
    const passage = `${longPassage} The committee ____ the proposal.`;
    expect(buildUnits(cloze, new Map([["cloze", { text: passage, imageUrls: [] }]])).units).toHaveLength(0);
  });

  it("makes a DILR set a unit, and keeps QA questions that share a setup out of the QA pool", () => {
    const set = [1, 2, 3, 4].map(() => q({ section: "DILR", comprehensionId: "s1" }));
    const pair = [q({ comprehensionId: "p1" }), q({ comprehensionId: "p1" })];
    const lone = q();
    const { units, singles } = buildUnits([...set, ...pair, lone], new Map([["s1", { text: "A table of sales.", imageUrls: ["t.png"] }], ["p1", { text: "Directions", imageUrls: [] }]]));
    expect(units.map((u: { kind: string }) => u.kind)).toEqual([KIND.dilr]);
    expect(singles.qa.map((x: Q) => x._id)).toEqual([lone._id]);
  });

  it("lets a checked figure reference through", () => {
    const fig = q({ text: "Refer to the graph of y = |x|." });
    expect(buildUnits([fig], new Map()).singles.qa).toHaveLength(0);
    expect(buildUnits([fig], new Map(), { allowQuestionIds: new Set([fig._id]) }).singles.qa).toHaveLength(1);
  });
});

describe("ordering", () => {
  it("shuffles the same way for the same seed", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    expect(seededShuffle(items, 7)).toEqual(seededShuffle(items, 7));
    expect(seededShuffle(items, 7)).not.toEqual(items);
    expect([...seededShuffle(items, 7)].sort((a, b) => a - b)).toEqual(items);
  });

  it("spreads a day's questions across papers", () => {
    const qs = ["a", "a", "a", "b", "b", "c"].map((p) => q({ paperSlug: p }));
    const [day] = chunkAcrossPapers(qs, 3);
    expect(new Set(day.map((x: Q) => x.paperSlug)).size).toBe(3);
  });

  it("puts VARC in the order RC, RC, verbal ability", () => {
    expect(interleaveVarc(["r1", "r2", "r3", "r4"], ["v1", "v2"])).toEqual(["r1", "r2", "v1", "r3", "r4", "v2"]);
    expect(interleaveVarc(["r1"], ["v1", "v2"])).toEqual(["r1", "v1", "v2"]);
  });
});
