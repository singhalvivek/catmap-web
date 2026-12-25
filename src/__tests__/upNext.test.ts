// upNext.test — the ordered list of what to do next: continue where left off, one passage, the Focus topics, a mock in the last weeks
import { describe, expect, it } from "vitest";
import { buildUpNext, type PracticeCoverage, type UpNextInputs } from "@/lib/upNext";
import { buildLearnerState } from "@/lib/learnerModel";
import type { GoalPlan, TopicPlan } from "@/app/cat-prep/models/learner";

const TODAY = "2026-12-23";
const NOW = new Date(`${TODAY}T12:00:00+05:30`);
const TIME = { hoursNeeded: 1, minutesPerDay: 30, fits: true, fittingPercentile: null };

const topic = (key: string, section: TopicPlan["section"], decision: TopicPlan["decision"], gain = 2, hours = 5): TopicPlan => ({
  key, href: null, name: key, section, group: "g", level: "weak", decision, perPaper: 1, gain, hours, why: "because",
});

const goal = (topics: TopicPlan[], phase: GoalPlan["phase"] = "build"): GoalPlan => ({
  targetPercentile: 95, strategy: "selective", examDate: "2027-11-28", targetMarks: 70, maxMarks: 204, currentMarks: 50,
  currentSource: "tests", latestMarks: 55, nowPercentile: 88, latestPercentile: 90, fewestTests: 1, aboveTarget: null, sections: [], topics,
  coverage: { basis: { perQuestion: 1.75, sectionPerQuestion: { VARC: 1.7, DILR: 1.8, QA: 1.75 }, available: 68 }, need: { need: 40, minimums: { VARC: 8, DILR: 12, QA: 8 }, ceiling: false }, count: { total: 40, bySection: { VARC: 20, DILR: 12, QA: 8 } }, suggested: [] },
  time: TIME, strategyTimes: { selective: TIME, everything: TIME, custom: TIME }, daysLeft: 300, phase, confidence: "good", estimated: true,
});

const coverage = (over: Partial<PracticeCoverage> = {}): PracticeCoverage => ({
  answeredBySet: {}, rcNumbers: [1, 2, 3], dilrSetsByChapter: { arrangements: [1, 2], "bar-graphs": [1] }, keylessBySet: {}, lastSetKey: null, ...over,
});

const inputs = (over: Partial<UpNextInputs> = {}): UpNextInputs => ({
  goal: goal([topic("percentages", "QA", "must"), topic("time-and-work", "QA", "must"), topic("arrangements", "DILR", "must"), topic("number-system", "QA", "skip")]),
  learner: buildLearnerState([], NOW),
  coverage: coverage(),
  today: TODAY,
  pyqYears: [2025, 2024, 2023],
  mockHref: "/cat-prep/pyq/cat-2025-slot-1-question-paper-solved/mock",
  daysSinceMock: null,
  ...over,
});

describe("buildUpNext", () => {
  it("lists a passage, then the Focus topics, with no time budget and nothing from Skip", () => {
    const items = buildUpNext(inputs());
    expect(items[0]).toMatchObject({ kind: "rc", href: "/cat-prep/practice/varc/reading-comprehensions/1" });
    expect(items.slice(1).map((i) => i.topicKey).sort()).toEqual(["arrangements", "percentages", "time-and-work"]);
    expect(items.some((i) => i.topicKey === "number-system")).toBe(false);
  });

  it("puts the unfinished chapter the student was last in first, at the next question", () => {
    const items = buildUpNext(inputs({ coverage: coverage({ lastSetKey: "quant-arithmetics-percentages", answeredBySet: { "quant-arithmetics-percentages": [1, 2, 3] } }) }));
    expect(items[0]).toMatchObject({ kind: "continue", topicKey: "percentages", href: "/cat-prep/practice/quant/arithmetics/percentages?q=4" });
    expect(items.filter((i) => i.topicKey === "percentages")).toHaveLength(1);
  });

  it("does not offer to continue a finished chapter", () => {
    const all = Array.from({ length: 20 }, (_, i) => i + 1);
    const items = buildUpNext(inputs({ coverage: coverage({ lastSetKey: "quant-arithmetics-percentages", answeredBySet: { "quant-arithmetics-percentages": all } }) }));
    expect(items.some((i) => i.kind === "continue")).toBe(false);
  });

  it("starts a topic at its first unanswered question, stepping over questions with no key", () => {
    const items = buildUpNext(inputs({ coverage: coverage({ answeredBySet: { "quant-arithmetics-percentages": [1] }, keylessBySet: { "quant-arithmetics-percentages": [2] } }) }));
    expect(items.find((i) => i.topicKey === "percentages")!.href).toBe("/cat-prep/practice/quant/arithmetics/percentages?q=3");
  });

  it("moves to the next DILR set, then to past-paper questions once the sets are used up", () => {
    expect(buildUpNext(inputs({ coverage: coverage({ answeredBySet: { "dilr-arrangements-1": [1] } }) })).find((i) => i.topicKey === "arrangements")!.href).toBe(
      "/cat-prep/practice/dilr/arrangements/2"
    );
    const usedUp = coverage({ dilrSetsByChapter: { arrangements: [1] }, answeredBySet: { "dilr-arrangements-1": [1] } });
    expect(buildUpNext(inputs({ coverage: usedUp })).find((i) => i.topicKey === "arrangements")!.href).toContain("pyq-by-topic?topic=arrangements");
  });

  it("puts the least recently practised Focus topic first among the topics", () => {
    const learner = buildLearnerState(
      [{ uid: "u", key: "k", source: "practice", setKey: "s", qNum: 1, qid: "q", topicKey: "percentages", section: "QA", correct: true, difficulty: 0, timeSec: 60, imported: false, at: new Date(`${TODAY}T09:00:00+05:30`) }],
      NOW
    );
    const topics = buildUpNext(inputs({ learner })).filter((i) => i.kind !== "rc");
    expect(topics[topics.length - 1].topicKey).toBe("percentages");
  });

  it("leads with a mock in the last weeks, unless one was taken in the last few days", () => {
    const mockPhase = goal([topic("percentages", "QA", "must")], "mock");
    expect(buildUpNext(inputs({ goal: mockPhase }))[0].kind).toBe("mock");
    expect(buildUpNext(inputs({ goal: mockPhase, daysSinceMock: 1 }))[0].kind).not.toBe("mock");
    expect(buildUpNext(inputs()).some((i) => i.kind === "mock")).toBe(false);
  });
});
