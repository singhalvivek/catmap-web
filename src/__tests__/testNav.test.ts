// testNav.test — the Save button moves on, wraps to Q1 at a section's end, and submits only at the test's end
import { describe, expect, it } from "vitest";
import { saveStep } from "@/app/cat-prep/daily-dose/challenge/lib/testNav";

describe("saveStep", () => {
  it("goes to the next question inside a section", () => {
    expect(saveStep(3, 24, false)).toEqual({ label: "Save & Next →", target: 4 });
    expect(saveStep(3, 24, true)).toEqual({ label: "Save & Next →", target: 4 });
  });

  it("goes back to the first question on the last question of a section that is not the last", () => {
    expect(saveStep(23, 24, false)).toEqual({ label: "Save & Go to Q1 →", target: 0 });
  });

  it("submits on the last question of the last section", () => {
    expect(saveStep(21, 22, true)).toEqual({ label: "Save & Submit", target: "submit" });
  });
});
