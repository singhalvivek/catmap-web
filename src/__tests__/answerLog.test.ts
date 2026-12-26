// answerLog.test — what the answer log accepts from the browser, and how a question's difficulty is set
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mongodb", () => ({ getDb: vi.fn() }));

import { difficultyFrom } from "@/lib/answerLog";
import { MAX_REPORTS_PER_CALL, MAX_SETS_PER_CALL, sanitizeReports } from "@/lib/answerReportInput";

describe("sanitizeReports", () => {
  const good = { setKey: "varc-rc-1", qNum: 2, given: "B", timeSec: 61.4 };

  it("keeps a well-formed report and rounds its time", () => {
    expect(sanitizeReports([good])).toEqual([{ ...good, timeSec: 61 }]);
  });

  it("drops malformed reports instead of trusting them", () => {
    expect(
      sanitizeReports([
        { ...good, qNum: 0 },
        { ...good, qNum: 1.5 },
        { ...good, given: "" },
        { ...good, given: "x".repeat(65) },
        { ...good, setKey: 7 },
        null,
        "B",
      ])
    ).toEqual([]);
  });

  it("forgets a time that cannot be a solve time", () => {
    expect(sanitizeReports([{ ...good, timeSec: 0 }])[0].timeSec).toBeNull();
    expect(sanitizeReports([{ ...good, timeSec: 7200 }])[0].timeSec).toBeNull();
    expect(sanitizeReports([{ ...good, timeSec: "60" }])[0].timeSec).toBeNull();
  });

  it("caps how many one call can send", () => {
    expect(sanitizeReports(Array.from({ length: MAX_REPORTS_PER_CALL + 5 }, () => good))).toHaveLength(MAX_REPORTS_PER_CALL);
  });

  it("caps how many distinct sets one call can make the server read", () => {
    const many = Array.from({ length: MAX_SETS_PER_CALL + 5 }, (_, i) => ({ ...good, setKey: `varc-rc-${i + 1}` }));
    expect(new Set(sanitizeReports(many).map((r) => r.setKey)).size).toBe(MAX_SETS_PER_CALL);
  });

  it("accepts nothing that is not a list", () => {
    expect(sanitizeReports({ answers: [good] })).toEqual([]);
  });
});

describe("difficultyFrom", () => {
  it("uses the crowd's accuracy when there is one: fewer right means harder", () => {
    expect(difficultyFrom({ crowdAccuracy: 0.5, difficulty: "Hard" })).toBeCloseTo(0);
    expect(difficultyFrom({ crowdAccuracy: 0.2, difficulty: "Unknown" })).toBeGreaterThan(1);
    expect(difficultyFrom({ crowdAccuracy: 0.9, difficulty: "Unknown" })).toBeLessThan(-1);
  });

  it("caps the scale so one odd question cannot dominate", () => {
    expect(difficultyFrom({ crowdAccuracy: 0.001, difficulty: "Unknown" })).toBe(3);
  });

  it("falls back to the band, then to 0", () => {
    expect(difficultyFrom({ crowdAccuracy: null, difficulty: "Easy" })).toBe(-1);
    expect(difficultyFrom({ crowdAccuracy: null, difficulty: "Unknown" })).toBe(0);
    expect(difficultyFrom(null)).toBe(0);
  });
});
