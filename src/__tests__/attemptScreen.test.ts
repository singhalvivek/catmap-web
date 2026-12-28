// attemptScreen.test — which screen a timed test's page and its review page show before and after Firebase answers, and what the landed and resumed events report
import { describe, expect, it } from "vitest";
import type { DailyChallengeDraft } from "../app/cat-prep/models/dailyChallenge";
import {
  answeredCount,
  attemptScreen,
  choiceFor,
  draftForTest,
  landedState,
  reviewScreen,
} from "../app/cat-prep/lib/attemptScreen";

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

describe("landedState", () => {
  it("counts a reader with a draft as resuming, even after they answered the prompt", () => {
    expect(landedState("resume", true)).toEqual({ auth_state: "signed_in", resuming_draft: true });
    expect(landedState("test", true)).toEqual({ auth_state: "signed_in", resuming_draft: true });
    expect(landedState("test", false)).toEqual({ auth_state: "signed_in", resuming_draft: false });
  });

  it("reports signed out, no challenge, and a result without a draft", () => {
    expect(landedState("sign_in", true)).toEqual({ auth_state: "signed_out", resuming_draft: false });
    expect(landedState("no_test", true)).toEqual({ auth_state: "no_challenge_today", resuming_draft: false });
    expect(landedState("result", true)).toEqual({ auth_state: "signed_in", resuming_draft: false });
  });
});

describe("choiceFor", () => {
  it("keeps a pick only for the account it was made for", () => {
    expect(choiceFor({ uid: "u1", choice: "resume" }, "u1")).toBe("resume");
    expect(choiceFor({ uid: "u1", choice: "fresh" }, "u2")).toBeNull();
    expect(choiceFor({ uid: "u1", choice: "fresh" }, null)).toBeNull();
    expect(choiceFor(null, "u1")).toBeNull();
  });
});

describe("draftForTest", () => {
  const draft = { testId: "t1", responses: { q1: 2, q2: null } } as unknown as DailyChallengeDraft;

  it("keeps a draft of the test on the page", () => {
    expect(draftForTest(draft, "t1")).toBe(draft);
  });

  it("drops a draft of another test, and any draft when there is no test", () => {
    expect(draftForTest(draft, "t2")).toBeNull();
    expect(draftForTest(draft, null)).toBeNull();
    expect(draftForTest(null, "t1")).toBeNull();
  });

  it("counts the answered questions, a skipped one included, and none without a draft", () => {
    expect(answeredCount(draft)).toBe(2);
    expect(answeredCount(null)).toBe(0);
    expect(answeredCount({ testId: "t1" } as unknown as DailyChallengeDraft)).toBe(0);
  });
});

describe("reviewScreen", () => {
  const signedIn = { status: "signed_in" as const, hasResult: false, settled: true };

  it("waits only while the result is unknown and none is on this device", () => {
    expect(reviewScreen({ ...signedIn, status: "unknown", settled: false })).toBe("loading");
    expect(reviewScreen({ ...signedIn, settled: false })).toBe("loading");
    expect(reviewScreen({ ...signedIn, hasResult: true, settled: false })).toBe("review");
  });

  it("asks a signed-out reader to sign in", () => {
    expect(reviewScreen({ ...signedIn, status: "signed_out" })).toBe("sign_in");
  });

  it("says there is nothing to review once the server found no result", () => {
    expect(reviewScreen(signedIn)).toBe("no_result");
    expect(reviewScreen({ ...signedIn, hasResult: true })).toBe("review");
  });
});
