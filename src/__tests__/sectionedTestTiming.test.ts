// sectionedTestTiming.test — a clock per section taken in order (CAT) against one clock for the whole test with free section switching (XAT)
import { describe, expect, it } from "vitest";
import type { DailyChallengeDraft, DailyTest, TestSection } from "../app/cat-prep/models/dailyChallenge";
import {
  canOpenSection,
  clockExpiry,
  hasFreeNavigation,
  initialClockSeconds,
  nextPosition,
  testTimeLimitSeconds,
} from "../app/cat-prep/lib/sectionedTestTiming";

const section = (name: string, questions: number, timeLimitSeconds: number): TestSection => ({
  name,
  timeLimitSeconds,
  questions: Array.from({ length: questions }, (_, i) => ({
    questionId: `${name}-${i + 1}`,
    order: i + 1,
    type: "mcq",
    text: "",
    imageUrls: [],
    options: null,
    timeLimitSeconds: null,
    comprehension: null,
  })),
});

const CAT: DailyTest = {
  testId: "cat",
  sections: [section("VARC", 24, 2400), section("DILR", 22, 2400), section("QA", 22, 2400)],
};

const XAT_2024: DailyTest = {
  testId: "xat",
  sections: [section("VALR", 26, 0), section("DM", 21, 0), section("QADI", 28, 0)],
  totalTimeLimitSeconds: 175 * 60,
};

describe("one clock for the whole test (XAT)", () => {
  it("runs the year's Part 1 minutes on one clock", () => {
    expect(hasFreeNavigation(XAT_2024)).toBe(true);
    expect(testTimeLimitSeconds(XAT_2024)).toBe(10500);
    expect(initialClockSeconds(XAT_2024)).toBe(10500);
  });

  it("resumes a draft on the clock it was saved with", () => {
    const draft = { sectionTimeLeft: 4321 } as DailyChallengeDraft;
    expect(initialClockSeconds(XAT_2024, draft)).toBe(4321);
  });

  it("submits when the clock runs out, from any section", () => {
    expect(clockExpiry(XAT_2024, 0)).toEqual({ kind: "submit" });
    expect(clockExpiry(XAT_2024, 2)).toEqual({ kind: "submit" });
  });

  it("opens any section, back and forth", () => {
    expect(canOpenSection(XAT_2024, 0, 2)).toBe(true);
    expect(canOpenSection(XAT_2024, 2, 0)).toBe(true);
    expect(canOpenSection(XAT_2024, 1, 1)).toBe(false);
    expect(canOpenSection(XAT_2024, 0, 3)).toBe(false);
  });

  it("goes on from a section's last question to the next section's first", () => {
    expect(nextPosition(XAT_2024, { sectionIndex: 0, questionIndex: 3 })).toEqual({ sectionIndex: 0, questionIndex: 4 });
    expect(nextPosition(XAT_2024, { sectionIndex: 0, questionIndex: 25 })).toEqual({ sectionIndex: 1, questionIndex: 0 });
    expect(nextPosition(XAT_2024, { sectionIndex: 2, questionIndex: 27 })).toBeNull();
  });
});

describe("a clock per section (CAT), unchanged", () => {
  it("starts on the first section's clock and totals the sections", () => {
    expect(hasFreeNavigation(CAT)).toBe(false);
    expect(initialClockSeconds(CAT)).toBe(2400);
    expect(testTimeLimitSeconds(CAT)).toBe(7200);
  });

  it("moves to the next section on its own clock, and submits after the last", () => {
    expect(clockExpiry(CAT, 0)).toEqual({ kind: "next_section", sectionIndex: 1, clockSeconds: 2400 });
    expect(clockExpiry(CAT, 2)).toEqual({ kind: "submit" });
  });

  it("opens only the next section: no going back", () => {
    expect(canOpenSection(CAT, 0, 1)).toBe(true);
    expect(canOpenSection(CAT, 1, 0)).toBe(false);
    expect(canOpenSection(CAT, 0, 2)).toBe(false);
  });

  it("stops at a section's last question", () => {
    expect(nextPosition(CAT, { sectionIndex: 0, questionIndex: 23 })).toBeNull();
    expect(nextPosition(CAT, { sectionIndex: 1, questionIndex: 0 })).toEqual({ sectionIndex: 1, questionIndex: 1 });
  });
});
