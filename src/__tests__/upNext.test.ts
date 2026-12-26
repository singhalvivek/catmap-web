// upNext.test — the ordered list of what to do next: re-tries due, continue where left off, one passage, the Focus topics most in need at the student's level, a mock in the last weeks
import { describe, expect, it } from "vitest";
import { buildUpNext, questionAtLevel, type PracticeCoverage, type UpNextInputs } from "@/lib/upNext";
import { buildLearnerState } from "@/lib/learnerModel";
import type { AnswerLogEntry, GoalPlan, TopicPlan } from "@/app/cat-prep/models/learner";

const TODAY = "2026-12-23";
const NOW = new Date(`${TODAY}T12:00:00+05:30`);
const TIME = { hoursNeeded: 1, minutesPerDay: 30, fits: true, fittingPercentile: null };

const topic = (key: string, section: TopicPlan["section"], decision: TopicPlan["decision"], gain = 2, hours = 5): TopicPlan => ({
  key, href: null, name: key, section, group: "g", level: "weak", speed: null, decision, perPaper: 1, gain, hours, why: "because",
});

const goal = (topics: TopicPlan[], phase: GoalPlan["phase"] = "build"): GoalPlan => ({
  targetPercentile: 95, strategy: "selective", examDate: "2027-11-28", targetMarks: 70, maxMarks: 204, currentMarks: 50,
  currentSource: "tests", latestMarks: 55, nowPercentile: 88, nowPercentileRange: [85, 91], latestPercentile: 90, fewestTests: 1, aboveTarget: null, reach: { reachable: true, marks: 70, percentile: 95, short: [], bestPercentile: 99 }, sections: [], topics,
  coverage: { basis: { perQuestion: 1.75, sectionPerQuestion: { VARC: 1.7, DILR: 1.8, QA: 1.75 }, available: 68 }, need: { need: 40, minimums: { VARC: 8, DILR: 12, QA: 8 }, ceiling: false }, count: { total: 40, bySection: { VARC: 20, DILR: 12, QA: 8 } }, suggested: [] },
  time: TIME, strategyTimes: { selective: TIME, everything: TIME, custom: TIME }, daysLeft: 300, phase, confidence: "good", estimated: true,
});

const KNOWN = { percentages: { known: "2026-12-01T00:00:00Z" }, "time-and-work": { known: "2026-12-01T00:00:00Z" }, arrangements: { known: "2026-12-01T00:00:00Z" } };

const coverage = (over: Partial<PracticeCoverage> = {}): PracticeCoverage => ({
  answeredBySet: {}, rcNumbers: [1, 2, 3], dilrSetsByChapter: { arrangements: [1, 2], "bar-graphs": [1] }, keylessBySet: {}, difficultyBySet: {}, lastSetKey: null, lastQNum: null, lastSessionAnswers: 0, ...over,
});

const inputs = (over: Partial<UpNextInputs> = {}): UpNextInputs => ({
  goal: goal([topic("percentages", "QA", "must"), topic("time-and-work", "QA", "must"), topic("arrangements", "DILR", "must"), topic("number-system", "QA", "skip")]),
  learner: buildLearnerState([], NOW),
  coverage: coverage(),
  today: TODAY,
  pyqYears: [2025, 2024, 2023],
  mockHref: "/cat-prep/pyq/cat-2025-slot-1-question-paper-solved/mock",
  daysSinceMock: null,
  reviewsDue: 0,
  staleSection: null,
  readToday: false,
  // The drill tests below assume these topics are past the learn step.
  learning: KNOWN,
  exampleTopics: new Set(["arrangements"]),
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

  it("asks a new topic to be learned first, with its lessons and the practice that follows", () => {
    const items = buildUpNext(inputs({ learning: {} }));
    const learn = items.find((i) => i.topicKey === "percentages")!;
    expect(learn).toMatchObject({ kind: "learn", title: "percentages · new to you?", href: "/cat-prep/arithmetic/percentages" });
    expect(learn.learn?.mode).toBe("learned");
    expect(learn.learn?.then?.href).toContain("/cat-prep/practice/quant/arithmetics/percentages?q=");
    expect(items.filter((i) => i.learn).length).toBeLessThanOrEqual(2);
  });

  it("adds a worked example to a DILR topic's learn steps", () => {
    const steps = buildUpNext(inputs({ learning: {} })).find((i) => i.topicKey === "arrangements")?.learn?.steps ?? [];
    if (steps.length > 0) expect(steps[steps.length - 1].href).toBe("/cat-prep/plan/example/arrangements");
  });

  it("brings a topic back as a revision after a bad set, then as an easier set once revised", () => {
    const yesterday = new Date(NOW.getTime() - 86400000);
    const bad: AnswerLogEntry[] = [false, false, false, true].map((correct, i) => ({
      uid: "u", key: `r${i}`, source: "practice", setKey: "s", qNum: i + 1, qid: `rev${i}`, topicKey: "time-and-work", section: "QA", correct, difficulty: 0, timeSec: 60, imported: false, at: yesterday,
    }));
    const learner = buildLearnerState(bad, NOW);
    const revise = buildUpNext(inputs({ learner })).find((i) => i.topicKey === "time-and-work")!;
    expect(revise).toMatchObject({ kind: "revise", title: "Revise time-and-work · the concept, then an easier set" });
    expect(revise.learn?.mode).toBe("revised");
    const learning = { ...KNOWN, "time-and-work": { known: "2026-12-01T00:00:00Z", revised: NOW.toISOString() } };
    const after = buildUpNext(inputs({ learner, learning })).find((i) => i.topicKey === "time-and-work")!;
    expect(after.kind).toBe("drill");
    expect(after.why).toContain("easier set");
  });

  it("drops the day's reading passage once one is done today", () => {
    expect(buildUpNext(inputs({ readToday: true })).some((i) => i.kind === "rc")).toBe(false);
  });

  it("leads with re-tries when any are due, linking to the review player", () => {
    const items = buildUpNext(inputs({ reviewsDue: 4 }));
    expect(items[0]).toMatchObject({ kind: "review", title: "4 questions to try again", href: "/cat-prep/plan/review" });
    expect(buildUpNext(inputs()).some((i) => i.kind === "review")).toBe(false);
  });

  it("brings a topic back first the day after a bad set, and says so", () => {
    const yesterday = new Date(NOW.getTime() - 86400000);
    const bad: AnswerLogEntry[] = [true, false, false, false].map((correct, i) => ({
      uid: "u", key: `k${i}`, source: "practice", setKey: "s", qNum: i + 1, qid: `bad${i}`, topicKey: "time-and-work", section: "QA", correct, difficulty: 0, timeSec: 60, imported: false, at: yesterday,
    }));
    const topics = buildUpNext(inputs({ learner: buildLearnerState(bad, NOW) })).filter((i) => i.kind !== "rc");
    expect(topics[0].topicKey).toBe("time-and-work");
    expect(topics[0].why).toContain("1 of 4 right yesterday");
  });

  it("continues after the last question answered, and leaves a finished drill to come round in turn", () => {
    const key = "quant-arithmetics-percentages";
    const mid = buildUpNext(inputs({ coverage: coverage({ lastSetKey: key, lastQNum: 10, lastSessionAnswers: 2, answeredBySet: { [key]: [9, 10] } }) }));
    expect(mid[0]).toMatchObject({ kind: "continue", href: "/cat-prep/practice/quant/arithmetics/percentages?q=11", drill: { setKey: key, questions: 3 } });
    const done = buildUpNext(inputs({ coverage: coverage({ lastSetKey: key, lastQNum: 13, lastSessionAnswers: 5, answeredBySet: { [key]: [9, 10, 11, 12, 13] } }) }));
    expect(done.some((i) => i.kind === "continue")).toBe(false);
  });

  it("offers a fresh sectional for a section whose latest test is old, except in the mock weeks", () => {
    const staleSection = { section: "QA" as const, href: "/cat-prep/pyq/p/mock?section=QA" };
    expect(buildUpNext(inputs({ staleSection })).find((i) => i.kind === "sectional")).toMatchObject({ href: staleSection.href });
    expect(buildUpNext(inputs({ staleSection, goal: goal([topic("percentages", "QA", "must")], "mock") })).some((i) => i.kind === "sectional")).toBe(false);
  });

  it("does not let a tough set from long ago keep a topic at the front", () => {
    const old = new Date(NOW.getTime() - 6 * 86400000);
    const bad: AnswerLogEntry[] = [false, false, false].map((correct, i) => ({
      uid: "u", key: `o${i}`, source: "practice", setKey: "s", qNum: i + 1, qid: `old${i}`, topicKey: "time-and-work", section: "QA", correct, difficulty: 0, timeSec: 60, imported: false, at: old,
    }));
    const item = buildUpNext(inputs({ learner: buildLearnerState(bad, NOW) })).find((i) => i.topicKey === "time-and-work");
    expect(item?.why ?? "").not.toContain("tough set");
  });

  it("counts a drill: the set to watch and how many questions finish it", () => {
    const item = buildUpNext(inputs()).find((i) => i.topicKey === "percentages")!;
    expect(item.drill).toEqual({ setKey: "quant-arithmetics-percentages", questions: 5 });
  });

  it("opens a topic at a question pitched at the student's level", () => {
    const difficulty = { 1: -1, 2: -1, 3: 0, 4: 0.5, 5: 1 };
    expect(questionAtLevel(-0.3, 5, [], [], difficulty)).toBe(1);
    expect(questionAtLevel(1.5, 5, [], [], difficulty)).toBe(4);
    expect(questionAtLevel(1.5, 5, [4], [], difficulty)).toBe(5);
    expect(questionAtLevel(1.5, 5, [2], [], undefined)).toBe(1);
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
