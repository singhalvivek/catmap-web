// pickerModel.test — what the chapter picker opens with, what it saves, and the one-tap fix when chapters fall short
import { describe, expect, it } from "vitest";
import { initialTicks, savePatch, topUp, countFor } from "@/app/cat-prep/plan/picker/pickerModel";
import { isEnough, type CoverageBasis } from "@/lib/coverage";
import { coverageNeed } from "@/lib/coverage";
import type { GoalCoverage, PlanSettings, TopicPlan } from "@/app/cat-prep/models/learner";

const topic = (key: string, section: TopicPlan["section"], perPaper: number, decision: TopicPlan["decision"] = "skip", gain = 1, hours = 5): TopicPlan => ({
  key, href: null, name: key, section, group: "g", level: "weak", speed: null, decision, perPaper, gain, hours, why: "",
});

// Real learner-topic keys, so prerequisites and the daily RC flag come from the constants.
const TOPICS: TopicPlan[] = [
  topic("reading-comprehension", "VARC", 16, "must"),
  topic("para-summary", "VARC", 2.3, "must"),
  topic("para-jumbles", "VARC", 2.2),
  topic("puzzles", "DILR", 3.9, "must"),
  topic("arrangements", "DILR", 2.0, "must"),
  topic("tables", "DILR", 3.1),
  topic("charts", "DILR", 3.3),
  topic("games-and-tournaments", "DILR", 1.0),
  topic("percentages", "QA", 0.9, "must"),
  topic("profit-and-loss", "QA", 1.2, "must"),
  topic("ratio-and-proportion", "QA", 2.1),
  topic("number-system", "QA", 2.3, "done"),
  topic("algebra-other", "QA", 1.9),
  topic("plane-geometry", "QA", 1.9),
];
const BASIS: CoverageBasis = { perQuestion: 1.751, sectionPerQuestion: { VARC: 1.7, DILR: 1.806, QA: 1.753 }, available: 45 };
const coverage = (target = 80): GoalCoverage => ({
  basis: BASIS,
  need: coverageNeed(target, BASIS),
  count: { total: 0, bySection: { VARC: 0, DILR: 0, QA: 0 } },
  suggested: ["reading-comprehension", "para-summary", "puzzles", "arrangements", "percentages", "profit-and-loss"],
});
const settings = (over: Partial<PlanSettings> = {}): PlanSettings => ({ targetPercentile: 80, strategy: "selective", pickedTopics: null, ...over });

describe("initialTicks", () => {
  it("opens on the suggestion, without the topics that are always in", () => {
    expect([...initialTicks(TOPICS, coverage(), settings())].sort()).toEqual(["arrangements", "para-summary", "percentages", "profit-and-loss", "puzzles"]);
  });

  it("opens on the student's own chapters, or on everything", () => {
    expect([...initialTicks(TOPICS, coverage(), settings({ strategy: "custom", pickedTopics: ["tables"] }))]).toEqual(["tables"]);
    expect(initialTicks(TOPICS, coverage(), settings({ strategy: "everything" })).has("number-system")).toBe(false);
    expect(initialTicks(TOPICS, coverage(), settings({ strategy: "everything" })).size).toBe(TOPICS.length - 2);
  });
});

describe("countFor", () => {
  it("counts strong and daily topics always, and a ticked chapter's prerequisites", () => {
    const { counted } = countFor(TOPICS, new Set(["profit-and-loss"]));
    expect(counted.has("reading-comprehension")).toBe(true);
    expect(counted.has("number-system")).toBe(true);
    expect(counted.has("percentages")).toBe(true);
  });
});

describe("savePatch", () => {
  it("saves an unchanged suggestion as the approach, so the plan keeps adapting", () => {
    expect(savePatch(TOPICS, initialTicks(TOPICS, coverage(), settings()), coverage())).toEqual({ strategy: "selective" });
  });

  it("saves every chapter as 'prepare everything'", () => {
    expect(savePatch(TOPICS, initialTicks(TOPICS, coverage(), settings({ strategy: "everything" })), coverage())).toEqual({ strategy: "everything" });
  });

  it("saves anything else as the student's own chapters, only what they ticked", () => {
    expect(savePatch(TOPICS, new Set(["tables", "profit-and-loss"]), coverage())).toEqual({ pickedTopics: ["tables", "profit-and-loss"] });
  });
});

describe("topUp", () => {
  it("adds the fewest chapters, short section first, to make the selection enough", () => {
    const ticked = new Set(["para-summary", "percentages"]);
    const cov = coverage(70);
    expect(isEnough(countFor(TOPICS, ticked).count, cov.need)).toBe(false);
    const added = topUp(TOPICS, ticked, cov);
    expect(added.length).toBeGreaterThan(0);
    expect(added.length).toBeLessThanOrEqual(3);
    expect(added[0].section).toBe("DILR");
  });
});
