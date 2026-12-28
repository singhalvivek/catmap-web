// dailyChallengeCardStatus.test — the Daily Dose card waits only for today's set and hydration, then shows login, take or done
import { describe, expect, it } from "vitest";
import { cardStatusFor } from "../app/cat-prep/lib/dailyChallengeCardStatus";

describe("cardStatusFor", () => {
  it("waits while today's set loads or the page hydrates", () => {
    expect(cardStatusFor(undefined, "signed_in", false)).toBe("pending");
    expect(cardStatusFor(true, "unknown", false)).toBe("pending");
  });

  it("says there is no set before anything about signing in", () => {
    expect(cardStatusFor(false, "signed_out", false)).toBe("absent");
    expect(cardStatusFor(false, "signed_in", true)).toBe("absent");
  });

  it("asks a signed-out reader to sign in", () => {
    expect(cardStatusFor(true, "signed_out", false)).toBe("login");
  });

  it("offers the set until a result is known, then shows it done", () => {
    expect(cardStatusFor(true, "signed_in", false)).toBe("cta");
    expect(cardStatusFor(true, "signed_in", true)).toBe("done");
  });
});
