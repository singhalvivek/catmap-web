// useAttemptPage.test — the landed event fires once with the final state, a resume pick is kept per account, and only Firebase's own user can clear a draft or save
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession } from "../app/cat-prep/lib/authSession";
import type { DailyChallengeDraft } from "../app/cat-prep/models/dailyChallenge";
import type { StoredResult } from "../app/cat-prep/lib/useStoredResult";
import type { PickedChoice } from "../app/cat-prep/lib/attemptScreen";

const h = vi.hoisted(() => ({
  stored: null as unknown as StoredResult,
  picked: null as PickedChoice | null,
  setPicked: vi.fn(),
  ref: { current: false },
  trackEvent: vi.fn(),
}));

// Stands in for React with one stored pick: the hook has exactly one useState of its own
// (useSignInAction's is mocked away), and every effect runs on every call, so these tests do
// not exercise the effect dependencies.
vi.mock("react", () => ({
  useMemo: (factory: () => unknown) => factory(),
  // Returns the stored pick, so a test can render as React would after setPicked.
  useState: () => [h.picked, h.setPicked],
  useRef: () => h.ref,
  useEffect: (effect: () => void) => effect(),
}));
vi.mock("../app/cat-prep/lib/useStoredResult", () => ({ useStoredResult: () => h.stored }));
vi.mock("../app/cat-prep/lib/useSignInAction", () => ({
  useSignInAction: () => ({ error: null, signIn: async () => undefined }),
}));
vi.mock("@/app/components/analytics", () => ({ trackEvent: h.trackEvent }));

import { useAttemptPage, type AttemptPageConfig } from "../app/cat-prep/lib/useAttemptPage";
import { SIGN_IN_LOCATION } from "../constants/analyticsEvents";

const ID = "2026-12-28";
const draft = { testId: "t1", responses: { q1: 1, q2: 3 } } as unknown as DailyChallengeDraft;
const remembered = { uid: "u1", displayName: null, email: null };

function configWith(saved: DailyChallengeDraft | null) {
  return {
    results: { readLocal: () => null, fetch: async () => null },
    drafts: { get: vi.fn(() => saved), clear: vi.fn() },
    signInLocation: SIGN_IN_LOCATION.dailyChallengeGate,
    events: { landed: "x_landed", resumed: "x_resumed", idParam: "x_id" },
  } satisfies AttemptPageConfig;
}

const beforeFirebase: AuthSession = { status: "signed_in", user: remembered, firebaseUser: null, confirmed: false };
const confirmed: AuthSession = {
  status: "signed_in",
  user: remembered,
  firebaseUser: { uid: "u1" } as AuthSession["firebaseUser"],
  confirmed: true,
};

beforeEach(() => {
  h.picked = null;
  h.setPicked.mockReset();
  h.trackEvent.mockReset();
  h.ref.current = false;
});

describe("useAttemptPage", () => {
  it("does not report landing before Firebase has answered and the result is known", () => {
    h.stored = { session: beforeFirebase, result: null, settled: true };
    useAttemptPage(configWith(null), ID, "t1");
    h.stored = { session: confirmed, result: null, settled: false };
    useAttemptPage(configWith(null), ID, "t1");
    expect(h.trackEvent).not.toHaveBeenCalled();
  });

  it("reports landing once, under the feature's event and id parameter", () => {
    h.stored = { session: confirmed, result: null, settled: true };
    useAttemptPage(configWith(draft), ID, "t1");
    useAttemptPage(configWith(draft), ID, "t1");
    expect(h.trackEvent).toHaveBeenCalledTimes(1);
    expect(h.trackEvent).toHaveBeenCalledWith("x_landed", {
      x_id: ID,
      auth_state: "signed_in",
      resuming_draft: true,
    });
  });

  it("offers the draft of the test on the page, and ignores one of another test", () => {
    h.stored = { session: beforeFirebase, result: null, settled: true };
    expect(useAttemptPage(configWith(draft), ID, "t1").screen).toBe("resume");
    expect(useAttemptPage(configWith(draft), ID, "t2").screen).toBe("test");
    expect(useAttemptPage(configWith(draft), ID, null).screen).toBe("no_test");
  });

  it("reports a resume with the answered count and keeps the pick for this account", () => {
    h.stored = { session: beforeFirebase, result: null, settled: true };
    useAttemptPage(configWith(draft), ID, "t1").resume();
    expect(h.trackEvent).toHaveBeenCalledWith("x_resumed", { x_id: ID, questions_answered: 2 });
    expect(h.setPicked).toHaveBeenCalledWith({ uid: "u1", choice: "resume" });
  });

  it("hands the draft to the test only after the reader chose to resume", () => {
    h.stored = { session: confirmed, result: null, settled: true };
    expect(useAttemptPage(configWith(draft), ID, "t1").testView.initialState).toBeUndefined();
    h.picked = { uid: "u1", choice: "fresh" };
    expect(useAttemptPage(configWith(draft), ID, "t1").testView.initialState).toBeUndefined();
    h.picked = { uid: "u1", choice: "resume" };
    expect(useAttemptPage(configWith(draft), ID, "t1").testView.initialState).toBe(draft);
    h.picked = { uid: "u2", choice: "resume" };
    expect(useAttemptPage(configWith(draft), ID, "t1").screen).toBe("resume");
  });

  it("clears the draft on a fresh start only for Firebase's own user", () => {
    h.stored = { session: beforeFirebase, result: null, settled: true };
    const early = configWith(draft);
    useAttemptPage(early, ID, "t1").startFresh();
    expect(early.drafts.clear).not.toHaveBeenCalled();
    expect(h.setPicked).toHaveBeenCalledWith({ uid: "u1", choice: "fresh" });

    h.stored = { session: confirmed, result: null, settled: true };
    const late = configWith(draft);
    useAttemptPage(late, ID, "t1").startFresh();
    expect(late.drafts.clear).toHaveBeenCalledWith("u1", ID);
  });

  it("lets the test track its start once the result is known, and save only as Firebase's user", () => {
    h.stored = { session: beforeFirebase, result: null, settled: true };
    expect(useAttemptPage(configWith(null), ID, "t1").testView).toMatchObject({ trackStart: false, canSave: false });
    h.stored = { session: confirmed, result: null, settled: false };
    expect(useAttemptPage(configWith(null), ID, "t1").testView).toMatchObject({ trackStart: false, canSave: true });
    h.stored = { session: confirmed, result: null, settled: true };
    expect(useAttemptPage(configWith(null), ID, "t1").testView).toMatchObject({ trackStart: true, canSave: true });
  });

  it("neither saves nor clears the draft when Firebase answers with another account", () => {
    const other: AuthSession = { ...confirmed, firebaseUser: { uid: "u2" } as AuthSession["firebaseUser"] };
    h.stored = { session: other, result: null, settled: true };
    const config = configWith(draft);
    const page = useAttemptPage(config, ID, "t1");
    expect(page.testView).toMatchObject({ trackStart: true, canSave: false });
    page.startFresh();
    expect(config.drafts.clear).not.toHaveBeenCalled();
  });

  it("does nothing on a fresh start with nobody signed in", () => {
    h.stored = { session: { status: "signed_out", user: null, firebaseUser: null, confirmed: true }, result: null, settled: true };
    const config = configWith(null);
    const page = useAttemptPage(config, ID, "t1");
    expect(page.screen).toBe("sign_in");
    page.startFresh();
    expect(config.drafts.clear).not.toHaveBeenCalled();
    expect(h.setPicked).not.toHaveBeenCalled();
  });
});
