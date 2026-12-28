// attemptScreen.test — which screen a timed test's page shows, before and after Firebase answers
import { describe, expect, it } from "vitest";
import { attemptScreen } from "../app/cat-prep/lib/attemptScreen";

const signedIn = { status: "signed_in" as const, hasTest: true, hasResult: false, hasDraft: false, choice: null };

describe("attemptScreen", () => {
  it("waits only while hydrating", () => {
    expect(attemptScreen({ ...signedIn, status: "unknown" })).toBe("loading");
  });

  it("asks a signed-out reader to sign in, whatever is saved", () => {
    expect(attemptScreen({ ...signedIn, status: "signed_out", hasResult: true, hasDraft: true })).toBe("sign_in");
  });

  it("says there is no test before looking for a result", () => {
    expect(attemptScreen({ ...signedIn, hasTest: false, hasResult: true })).toBe("no_test");
  });

  it("shows a saved result ahead of a draft", () => {
    expect(attemptScreen({ ...signedIn, hasResult: true, hasDraft: true })).toBe("result");
  });

  it("offers to resume a draft until the reader picks", () => {
    expect(attemptScreen({ ...signedIn, hasDraft: true })).toBe("resume");
    expect(attemptScreen({ ...signedIn, hasDraft: true, choice: "resume" })).toBe("test");
    expect(attemptScreen({ ...signedIn, hasDraft: true, choice: "fresh" })).toBe("test");
  });

  it("opens the test when nothing is saved", () => {
    expect(attemptScreen(signedIn)).toBe("test");
  });

  it("switches to a result that arrives after the test opened", () => {
    expect(attemptScreen({ ...signedIn, choice: "fresh", hasResult: true })).toBe("result");
  });
});
