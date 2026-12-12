// inactiveRules.test — who counts as inactive for the re-engagement segment, and the Resend segment diff
import { describe, expect, it } from "vitest";
import { diffMembers, lastActiveAt, latest, maskEmail, pickInactive, segmentName } from "../../scripts/lib/inactiveRules.mjs";

const NOW = new Date("2026-12-12T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const optedIn = { email: { granted: true } };

describe("latest / lastActiveAt", () => {
  it("picks the newest time and ignores missing ones", () => {
    expect(latest(undefined, daysAgo(5), null, daysAgo(2))).toEqual(daysAgo(2));
    expect(latest(undefined, null)).toBeNull();
  });

  it("uses a visit or attempt over profile setup", () => {
    const profile = { createdAt: daysAgo(60), completedAt: daysAgo(60), lastSeenAt: daysAgo(20) };
    expect(lastActiveAt(profile, daysAgo(3))).toEqual(daysAgo(3));
    expect(lastActiveAt(profile, undefined)).toEqual(daysAgo(20));
  });

  it("falls back to profile setup when nothing else exists", () => {
    expect(lastActiveAt({ createdAt: daysAgo(40) }, undefined)).toEqual(daysAgo(40));
  });
});

describe("pickInactive", () => {
  const profiles = [
    { uid: "quiet", email: "Quiet@Example.com", consents: optedIn, createdAt: daysAgo(30) },
    { uid: "visited", email: "v@example.com", consents: optedIn, createdAt: daysAgo(30), lastSeenAt: daysAgo(2) },
    { uid: "studied", email: "s@example.com", consents: optedIn, createdAt: daysAgo(30) },
    { uid: "no-consent", email: "n@example.com", consents: { email: { granted: false } }, createdAt: daysAgo(30) },
    { uid: "skipped", email: "k@example.com", createdAt: daysAgo(30) },
    { uid: "new", email: "new@example.com", consents: optedIn, createdAt: daysAgo(3) },
  ];
  const attempts = new Map([["studied", daysAgo(1)]]);

  it("keeps only opted-in people with no activity in the window, emails lowercased", () => {
    expect(pickInactive(profiles, attempts, NOW, 14).map((p: { email: string }) => p.email)).toEqual(["quiet@example.com"]);
  });

  it("treats exactly N days ago as still active", () => {
    const edge = [{ uid: "e", email: "e@x.com", consents: optedIn, createdAt: daysAgo(14) }];
    expect(pickInactive(edge, new Map(), NOW, 14)).toEqual([]);
  });

  it("with 0 days, every opted-in person is included", () => {
    expect(pickInactive(profiles, attempts, NOW, 0).map((p: { uid: string }) => p.uid).sort()).toEqual(["new", "quiet", "studied", "visited"]);
  });
});

describe("diffMembers", () => {
  it("adds the missing, removes the extra, ignoring case", () => {
    expect(diffMembers(["a@x.com", "B@x.com"], ["b@x.com", "c@x.com"])).toEqual({ add: ["a@x.com"], remove: ["c@x.com"] });
  });

  it("changes nothing when already equal", () => {
    expect(diffMembers(["a@x.com"], ["A@X.com"])).toEqual({ add: [], remove: [] });
  });
});

describe("labels", () => {
  it("names the segment and masks emails", () => {
    expect(segmentName(14)).toBe("Inactive 14+ days");
    expect(maskEmail("viveksingh@gmail.com")).toBe("vi…@gmail.com");
  });
});
