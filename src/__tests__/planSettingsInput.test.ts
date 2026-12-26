// planSettingsInput.test — the plan's settings are validated one step at a time, and the exam date is the next CAT
import { describe, expect, it } from "vitest";
import { examDateFor, lastSundayOfNovember, parsePlanSettingsPatch } from "@/lib/planSettingsInput";

const TODAY = "2026-12-25";

describe("lastSundayOfNovember", () => {
  it("matches the recent CAT dates", () => {
    expect(lastSundayOfNovember(2025)).toBe("2025-11-30");
    expect(lastSundayOfNovember(2026)).toBe("2026-11-29");
    expect(lastSundayOfNovember(2027)).toBe("2027-11-28");
  });
});

describe("examDateFor", () => {
  it("uses the profile's target year when it is ahead, else the next CAT", () => {
    expect(examDateFor(TODAY, 2028)).toBe("2028-11-26");
    expect(examDateFor(TODAY, 2026)).toBe("2027-11-28");
    expect(examDateFor(TODAY, null)).toBe("2027-11-28");
    expect(examDateFor("2027-06-01", null)).toBe("2027-11-28");
  });
});

describe("parsePlanSettingsPatch", () => {
  it("accepts the target alone and rounds it to one decimal", () => {
    expect(parsePlanSettingsPatch({ targetPercentile: "97.46" })).toEqual({ ok: true, patch: { targetPercentile: 97.5 } });
  });

  it("accepts the strategy alone", () => {
    expect(parsePlanSettingsPatch({ strategy: "everything" })).toEqual({ ok: true, patch: { strategy: "everything" } });
  });

  it("names each field that is wrong", () => {
    const r = parsePlanSettingsPatch({ targetPercentile: 100, strategy: "auto" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["strategy", "targetPercentile"]);
  });

  it("refuses an empty change", () => {
    expect(parsePlanSettingsPatch({}).ok).toBe(false);
    expect(parsePlanSettingsPatch(null).ok).toBe(false);
  });

  it("takes the student's own chapters as 'custom', only known keys, each once, without the daily reading", () => {
    expect(parsePlanSettingsPatch({ pickedTopics: ["tables", "tables", "reading-comprehension", "percentages"] })).toEqual({
      ok: true,
      patch: { pickedTopics: ["tables", "percentages"], strategy: "custom" },
    });
  });

  it("refuses unknown chapters and an empty pick", () => {
    expect(parsePlanSettingsPatch({ pickedTopics: ["not-a-chapter"] }).ok).toBe(false);
    expect(parsePlanSettingsPatch({ pickedTopics: ["reading-comprehension"] }).ok).toBe(false);
    expect(parsePlanSettingsPatch({ pickedTopics: "tables" }).ok).toBe(false);
  });
});
