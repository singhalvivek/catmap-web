// progressMap.test — a kept copy of topic statuses is read back only when every status is a real one
import { describe, expect, it } from "vitest";
import { isProgressMap } from "../app/cat-prep/lib/progressMap";

describe("isProgressMap", () => {
  it("accepts statuses by node id, including none", () => {
    expect(isProgressMap({ 1: "COMPLETED", 7: "IN_PROGRESS", 9: "NOT_STARTED" })).toBe(true);
    expect(isProgressMap({})).toBe(true);
  });

  it("rejects unknown statuses, arrays and non-objects", () => {
    expect(isProgressMap({ 1: "DONE" })).toBe(false);
    expect(isProgressMap({ 1: 2 })).toBe(false);
    expect(isProgressMap(["COMPLETED"])).toBe(false);
    expect(isProgressMap(null)).toBe(false);
  });
});
