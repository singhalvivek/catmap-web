// progressPath.test — the path climbs from the starting marks to the target by its end date, and the status says how far off it the student is
import { describe, expect, it } from "vitest";
import { pathMarksOn, trackStatus } from "@/lib/progressPath";

const PATH = { start: "2027-01-01", startMarks: 40, pathEnd: "2027-10-14" };

describe("pathMarksOn", () => {
  it("starts at the starting marks and reaches the target at the end, flat after", () => {
    expect(pathMarksOn("2027-01-01", PATH, 70)).toBe(40);
    expect(pathMarksOn("2027-10-14", PATH, 70)).toBe(70);
    expect(pathMarksOn("2027-11-28", PATH, 70)).toBe(70);
    const mid = pathMarksOn("2027-05-24", PATH, 70);
    expect(mid).toBeGreaterThan(50);
    expect(mid).toBeLessThan(60);
  });

  it("stays flat when the student starts at or above the target", () => {
    expect(pathMarksOn("2027-05-01", { ...PATH, startMarks: 80 }, 70)).toBe(80);
  });
});

describe("trackStatus", () => {
  it("calls a couple of marks either way on track, and names the gap otherwise", () => {
    expect(trackStatus(51, 50)).toBe("On track");
    expect(trackStatus(45, 50)).toBe("5 behind");
    expect(trackStatus(56, 50)).toBe("6 ahead");
  });
});
