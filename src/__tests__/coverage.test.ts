// coverage.test — how many questions a paper a goal needs, for any target, and how a set of chapters is counted against it
import { describe, expect, it } from "vitest";
import { countCoverage, countedTopics, coverageNeed, coversGoal, isEnough, shortSection, supportedPercentile, type CoverageBasis } from "@/lib/coverage";

// About what the engine's value function gives at "reliable" on recent papers.
const BASIS: CoverageBasis = { perQuestion: 1.751, sectionPerQuestion: { VARC: 1.7, DILR: 1.806, QA: 1.753 }, available: 68 };

describe("coverageNeed", () => {
  it.each([
    [85, 29],
    [90, 34],
    [92, 37],
    [95, 41],
    [97, 44],
    [98, 48],
    [99, 55],
    [99.5, 61],
  ])("needs about the right questions a paper for %s percentile", (target, need) => {
    const n = coverageNeed(target, BASIS);
    expect(n.need).toBe(need);
    expect(n.ceiling).toBe(false);
  });

  it("asks DILR for one set beyond its floor, so one missing set type still leaves it covered", () => {
    const n = coverageNeed(98, BASIS);
    expect(n.minimums.DILR).toBeGreaterThan(12);
    expect(n.minimums.DILR).toBeLessThan(13.5);
  });

  it("says when even every chapter falls short, instead of 'not enough' forever", () => {
    expect(coverageNeed(99.9, BASIS).ceiling).toBe(true);
  });

  it("matches the owner's example: 150 marks' worth ticked evenly is enough for 98", () => {
    const even = { total: 50, bySection: { VARC: 21, DILR: 14.5, QA: 14.5 } };
    expect(isEnough(even, coverageNeed(98, BASIS))).toBe(true);
  });
});

describe("counting chapters", () => {
  const topics = [
    { key: "rc", section: "VARC" as const, perPaper: 16 },
    { key: "puzzles", section: "DILR" as const, perPaper: 3.87 },
    { key: "tables", section: "DILR" as const, perPaper: 3.11 },
    { key: "percentages", section: "QA" as const, perPaper: 0.89 },
    { key: "profit", section: "QA" as const, perPaper: 1.22 },
  ];

  it("is additive: ticking a chapter moves the count by exactly the number on its row", () => {
    const without = countCoverage(topics, new Set(["rc", "puzzles"]));
    const withTables = countCoverage(topics, new Set(["rc", "puzzles", "tables"]));
    expect(Math.round((withTables.total - without.total) * 10) / 10).toBe(3.1);
    expect(withTables.bySection.DILR).toBe(7);
  });

  it("brings a chapter's prerequisites along, unless they are already strong", () => {
    const prereq = (k: string) => (k === "profit" ? ["percentages"] : []);
    expect([...countedTopics(["profit"], prereq, ["rc"], () => false)].sort()).toEqual(["percentages", "profit", "rc"]);
    expect([...countedTopics(["profit"], prereq, ["rc"], (k) => k === "percentages")].sort()).toEqual(["profit", "rc"]);
  });

  it("names the section that is short, and never calls a selection enough while one is", () => {
    const noDilr = { total: 50, bySection: { VARC: 26, DILR: 0, QA: 24 } };
    const need = coverageNeed(98, BASIS);
    expect(shortSection(noDilr, need)).toBe("DILR");
    expect(isEnough(noDilr, need)).toBe(false);
  });

  it("only claims a goal the chapters cover in every section, so it cannot contradict a section warning", () => {
    const noDilr = { total: 50, bySection: { VARC: 26, DILR: 0, QA: 24 } };
    const supported = supportedPercentile(noDilr, BASIS);
    expect(supported === null || isEnough(noDilr, coverageNeed(supported, BASIS))).toBe(true);
    expect(supportedPercentile({ total: 50, bySection: { VARC: 21, DILR: 14.5, QA: 14.5 } }, BASIS)!).toBeGreaterThanOrEqual(98);
  });
});

describe("coversGoal", () => {
  const count = (VARC: number, DILR: number, QA: number) => ({ total: VARC + DILR + QA, bySection: { VARC, DILR, QA } });

  it("never covers a goal with a section below its minimum, however high the total", () => {
    const need = coverageNeed(95, BASIS);
    expect(coversGoal(count(24, 22, 0), need, BASIS.available)).toBe(false);
  });

  it("asks for every chapter when the goal is beyond what the paper offers", () => {
    const small = { ...BASIS, available: 60 };
    const need = coverageNeed(99.8, small);
    expect(need.ceiling).toBe(true);
    expect(coversGoal(count(24, 22, 10), need, small.available)).toBe(false);
    expect(coversGoal(count(22, 20, 18), need, small.available)).toBe(true);
  });

  it("covers a reachable goal once the total and every section are there", () => {
    const need = coverageNeed(90, BASIS);
    expect(coversGoal(count(16, 14, 14), need, BASIS.available)).toBe(isEnough(count(16, 14, 14), need));
  });
});
