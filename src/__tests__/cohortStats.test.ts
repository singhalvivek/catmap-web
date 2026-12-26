// cohortStats.test — the band calibration, learned hours and a student's pace, each held back until there is enough data
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mongodb", () => ({ getDb: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn }));

import {
  CALIBRATION_MIN_ANSWERS,
  EMPTY_COHORT,
  HOURS_LIMITS,
  bandOffsetsFrom,
  calibrateEntries,
  learnedHours,
  learningRate,
  type CohortStats,
} from "@/lib/cohortStats";
import { getLearnerTopic } from "@/constants/learnerTopics";
import type { AnswerLogEntry } from "@/app/cat-prep/models/learner";

const N = CALIBRATION_MIN_ANSWERS;
const bands = (acc: number, n = N) => ({ Easy: { n, correct: Math.round(n * acc) }, Medium: { n, correct: Math.round(n * acc) }, "Medium-Hard": { n, correct: Math.round(n * acc) }, Hard: { n, correct: Math.round(n * acc) } });

describe("bandOffsetsFrom", () => {
  it("moves nothing until both sides have enough answers", () => {
    expect(bandOffsetsFrom({ pyq: { n: N - 1, correct: 100, meanDifficulty: 0 }, bands: bands(0.9) })).toEqual(EMPTY_COHORT.bandOffsets);
    expect(bandOffsetsFrom({ pyq: { n: N, correct: N / 2, meanDifficulty: 0 }, bands: bands(0.9, N - 1) })).toEqual(EMPTY_COHORT.bandOffsets);
  });

  it("makes a band easier on the crowd scale when the same students get it right far more often than its step says", () => {
    const offsets = bandOffsetsFrom({ pyq: { n: N, correct: N / 2, meanDifficulty: 0 }, bands: bands(0.88) });
    expect(offsets.Medium).toBeLessThan(-1);
  });

  it("shifts only practice answers", () => {
    const base = { uid: "u", key: "k", qNum: 1, qid: "q", topicKey: "percentages", section: "QA" as const, correct: true, timeSec: 60, imported: false, at: new Date() };
    const practice: AnswerLogEntry = { ...base, source: "practice", setKey: "quant-arithmetics-percentages", difficulty: 0 };
    const pyq: AnswerLogEntry = { ...base, source: "pyq_mock", setKey: "cat-2025-slot-1-question-paper-solved", difficulty: 0 };
    const [p, q] = calibrateEntries([practice, pyq], { ...EMPTY_COHORT.bandOffsets, Medium: -0.8 });
    expect(p.difficulty).toBeCloseTo(-0.8);
    expect(q.difficulty).toBe(0);
  });
});

describe("learned hours and pace", () => {
  const cohort = (students: number, medianRate = 0.5): CohortStats => ({ ...EMPTY_COHORT, topics: { percentages: { students, medianRate } } });
  const base = getLearnerTopic("percentages")!.baseHours;
  const measured = (Math.log(0.8 / 0.2) - Math.log(0.3 / 0.7)) / 0.5;

  it("keeps the hand table with no data or no usable growth, and leans to the measured hours as students add up", () => {
    expect(learnedHours(EMPTY_COHORT).percentages).toBe(base);
    expect(learnedHours(cohort(500, 0.01)).percentages).toBe(base);
    const few = learnedHours(cohort(5)).percentages;
    const many = learnedHours(cohort(500)).percentages;
    expect(Math.abs(many - measured)).toBeLessThan(Math.abs(few - measured));
  });

  it("never moves a topic's hours beyond half or twice the hand table", () => {
    expect(learnedHours(cohort(5000, 0.06)).percentages).toBeCloseTo(base * HOURS_LIMITS.max);
    expect(learnedHours(cohort(5000, 50)).percentages).toBeCloseTo(base * HOURS_LIMITS.min);
  });

  it("calls a student fast when their ability grew faster than the cohort's, shrunk towards typical", () => {
    expect(learningRate(new Map(), cohort(100))).toBe(1);
    const quick = learningRate(new Map([["percentages", 1]]), cohort(100));
    expect(quick).toBeGreaterThan(1);
    expect(quick).toBeLessThan(2);
    expect(learningRate(new Map([["percentages", -0.4]]), cohort(100))).toBeLessThan(1);
  });
});
