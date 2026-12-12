// userProfileInput.test — profile form validation, Indian-mobile normalisation and the target-year window
import { describe, it, expect } from "vitest";
import { normalizeIndianMobile, parseProfileInput } from "../lib/userProfileInput";
import { targetYearOptions } from "../constants/userProfile";

const DEC_2026 = new Date(2026, 11, 11);
const JUNE_2027 = new Date(2027, 5, 1);

const valid = {
  name: "  Asha   Rao ",
  targetExam: "CAT",
  targetYear: "2027",
  currentStatus: "working",
  whatsapp: "98765 43210",
  updatesConsent: true,
};

describe("normalizeIndianMobile", () => {
  it.each([
    ["98765 43210", "+919876543210"],
    ["+91-98765-43210", "+919876543210"],
    ["+91 (987) 654 3210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["6000000000", "+916000000000"],
  ])("accepts %s", (raw, expected) => {
    expect(normalizeIndianMobile(raw)).toBe(expected);
  });

  it.each(["12345", "5876543210", "98765432101", "+1 415 555 0100", "abcdefghij", ""])(
    "rejects %s",
    (raw) => {
      expect(normalizeIndianMobile(raw)).toBeNull();
    },
  );
});

describe("targetYearOptions", () => {
  it("starts next year once this year's CAT has been sat", () => {
    expect(targetYearOptions(DEC_2026)).toEqual([2027, 2028, 2029]);
  });

  it("turns over on IST's 1 December, not UTC's", () => {
    // 30 Nov 20:00 UTC is already 1 Dec 01:30 in India.
    expect(targetYearOptions(new Date(Date.UTC(2026, 10, 30, 20, 0)))).toEqual([2027, 2028, 2029]);
    expect(targetYearOptions(new Date(Date.UTC(2026, 10, 30, 18, 0)))).toEqual([2026, 2027, 2028]);
  });

  it("keeps a stored year that has dropped out of the window", () => {
    expect(targetYearOptions(DEC_2026, 2026)).toEqual([2026, 2027, 2028, 2029]);
    expect(targetYearOptions(DEC_2026, 2028)).toEqual([2027, 2028, 2029]);
  });

  it("starts this year before the exam", () => {
    expect(targetYearOptions(JUNE_2027)).toEqual([2027, 2028, 2029]);
    expect(targetYearOptions(new Date(2027, 10, 30))).toEqual([2027, 2028, 2029]);
  });
});

describe("parseProfileInput", () => {
  it("normalises a valid form", () => {
    const r = parseProfileInput(valid, DEC_2026);
    expect(r).toEqual({
      ok: true,
      value: {
        name: "Asha Rao",
        targetExam: "CAT",
        targetYear: 2027,
        currentStatus: "working",
        whatsapp: "+919876543210",
        updatesConsent: true,
      },
    });
  });

  it("requires name, exam, year and status", () => {
    const r = parseProfileInput({}, DEC_2026);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(
        ["currentStatus", "name", "targetExam", "targetYear", "whatsapp"].sort(),
      );
    }
  });

  it("rejects values outside the offered options", () => {
    const r = parseProfileInput(
      { ...valid, targetExam: "JEE", targetYear: "2026", currentStatus: "retired" },
      DEC_2026,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["currentStatus", "targetExam", "targetYear"]);
  });

  it("accepts the profile's stored year after its sitting has passed", () => {
    const stale = { ...valid, targetYear: "2026" };
    expect(parseProfileInput(stale, DEC_2026).ok).toBe(false);
    expect(parseProfileInput(stale, DEC_2026, 2026).ok).toBe(true);
  });

  it("stores a valid WhatsApp number in E.164", () => {
    const r = parseProfileInput({ ...valid, whatsapp: "098765 43210" }, DEC_2026);
    expect(r.ok && r.value.whatsapp).toBe("+919876543210");
  });

  it("rejects an invalid WhatsApp number even without consent", () => {
    const r = parseProfileInput({ ...valid, whatsapp: "12345", updatesConsent: false }, DEC_2026);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.whatsapp).toBeDefined();
  });

  it("requires a WhatsApp number", () => {
    const r = parseProfileInput({ ...valid, whatsapp: "  " }, DEC_2026);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.whatsapp).toBe("Enter your WhatsApp number.");
  });

  it("treats anything but literal true as no consent", () => {
    const r = parseProfileInput({ ...valid, updatesConsent: "true" }, DEC_2026);
    expect(r.ok && r.value.updatesConsent).toBe(false);
  });
});
