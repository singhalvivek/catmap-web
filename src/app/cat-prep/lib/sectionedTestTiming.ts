// sectionedTestTiming — a sectioned test's clock rules: a clock per section taken in order (CAT), or one clock for the whole test with free section switching (XAT)
import type { DailyChallengeDraft, DailyTest } from "../models/dailyChallenge";

/** One clock for the whole test, so any section can be opened while it runs. */
export function hasFreeNavigation(test: DailyTest): boolean {
  return test.totalTimeLimitSeconds !== undefined;
}

export function testTimeLimitSeconds(test: DailyTest): number {
  return test.totalTimeLimitSeconds ?? test.sections.reduce((n, s) => n + s.timeLimitSeconds, 0);
}

/** The clock at the start: a resumed draft's, else the whole test's or the first section's. */
export function initialClockSeconds(test: DailyTest, draft?: DailyChallengeDraft): number {
  return draft?.sectionTimeLeft ?? test.totalTimeLimitSeconds ?? test.sections[0]?.timeLimitSeconds ?? 0;
}

export type ClockExpiry = { kind: "submit" } | { kind: "next_section"; sectionIndex: number; clockSeconds: number };

/** What the clock running out does: ends the test, or opens the next section on its own clock. */
export function clockExpiry(test: DailyTest, sectionIndex: number): ClockExpiry {
  if (hasFreeNavigation(test) || sectionIndex >= test.sections.length - 1) return { kind: "submit" };
  const next = sectionIndex + 1;
  return { kind: "next_section", sectionIndex: next, clockSeconds: test.sections[next].timeLimitSeconds };
}

/** Under a clock per section, sections are forward-only; under one clock any section can be opened. */
export function canOpenSection(test: DailyTest, from: number, to: number): boolean {
  if (to < 0 || to >= test.sections.length || to === from) return false;
  return hasFreeNavigation(test) || to === from + 1;
}

export type TestPosition = { sectionIndex: number; questionIndex: number };

/**
 * Where "Save & Next" goes: the next question, or from a section's last question the next
 * section's first under one clock. Null when there is nowhere to go (a section's end under its
 * own clock, or the test's last question).
 */
export function nextPosition(test: DailyTest, { sectionIndex, questionIndex }: TestPosition): TestPosition | null {
  if (questionIndex + 1 < (test.sections[sectionIndex]?.questions.length ?? 0)) {
    return { sectionIndex, questionIndex: questionIndex + 1 };
  }
  if (hasFreeNavigation(test) && sectionIndex + 1 < test.sections.length) {
    return { sectionIndex: sectionIndex + 1, questionIndex: 0 };
  }
  return null;
}
