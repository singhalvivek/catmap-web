// PyqMockPageClient — sign-in gate, then the paper's result, the resume prompt or the mock; shown from what this device knows before Firebase answers (P013)
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import {
  pyqMockResults,
  getPyqMockDraft,
  clearPyqMockDraft,
} from "@/app/cat-prep/lib/pyqMockStore";
import { useStoredResult } from "@/app/cat-prep/lib/useStoredResult";
import { attemptScreen, landedState, type DraftChoice } from "@/app/cat-prep/lib/attemptScreen";
import PyqMockTestView from "./PyqMockTestView";
import ResultView from "@/app/cat-prep/daily-dose/challenge/components/ResultView";
import ExamNotice from "@/app/cat-prep/components/ExamNotice";
import { trackEvent } from "@/app/components/analytics";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
};

const LOADING = (
  <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
    <p className="ed-muted" style={{ fontSize: 15 }}>Loading…</p>
  </div>
);

export default function PyqMockPageClient({ test, paperSlug, paperLabel }: Props) {
  const { session, result: priorResult, settled } = useStoredResult(pyqMockResults, paperSlug);
  const uid = session.user?.uid ?? null;
  // Tied to the account it was made for: if Firebase answers with someone else, they are asked.
  const [picked, setPicked] = useState<{ uid: string; choice: DraftChoice } | null>(null);
  const choice = picked !== null && picked.uid === uid ? picked.choice : null;
  const [authError, setAuthError] = useState<string | null>(null);
  const landedFired = useRef(false);

  const storedDraft = useMemo(() => (uid ? getPyqMockDraft(uid, paperSlug) : null), [uid, paperSlug]);
  const draft = storedDraft && storedDraft.testId === test.testId ? storedDraft : null;
  const screen = attemptScreen({
    status: session.status,
    hasTest: true,
    hasResult: priorResult !== null,
    hasDraft: draft !== null,
    choice,
  });

  // Once, with the final state: after Firebase has answered and the result is known.
  useEffect(() => {
    if (landedFired.current || !session.confirmed || !settled || screen === "loading") return;
    landedFired.current = true;
    trackEvent("pyq_mock_landed", { paper_slug: paperSlug, ...landedState(screen, draft !== null) });
  }, [session.confirmed, settled, screen, paperSlug, draft]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqMockGate);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  const handleResume = () => {
    trackEvent("pyq_mock_resumed", {
      paper_slug: paperSlug,
      questions_answered: draft ? Object.keys(draft.responses ?? {}).length : 0,
    });
    if (uid) setPicked({ uid, choice: "resume" });
  };

  const handleFreshStart = () => {
    if (!uid) return;
    // Deleted only for Firebase's own user. Before it answers, the fresh mock's first autosave
    // (once Firebase confirms this user) overwrites the draft, and a remembered user who turns
    // out to be someone else keeps theirs.
    if (session.firebaseUser?.uid === uid) clearPyqMockDraft(uid, paperSlug);
    setPicked({ uid, choice: "fresh" });
  };

  // Only while hydrating: from the next render the remembered user (or nobody) is known.
  if (screen === "loading") return LOADING;

  if (screen === "sign_in" || !uid) {
    return (
      <SignInGate
        title="Sign in to take the mock test"
        reason="Your result is saved to your account so you can review it later. You get one attempt per paper."
        test={test}
        error={authError}
        onSignIn={handleLogin}
        backHref="/cat-prep/pyq"
        backLabel="Back to past papers"
      />
    );
  }

  if (screen === "result" && priorResult) {
    return (
      <ResultView
        result={priorResult}
        test={test}
        saveError={false}
        is_returning={true}
        title={paperLabel}
        backHref="/cat-prep/pyq"
        backLabel="Back to past papers"
        analyticsEvent="pyq_mock_result_viewed"
        analysisHref={`/cat-prep/pyq/${paperSlug}/analysis`}
        reviewHref={`/cat-prep/pyq/${paperSlug}/mock/review`}
      />
    );
  }

  if (screen === "resume") {
    return (
      <ExamNotice
        title="Resume your mock?"
        reason="You have an unfinished attempt on this paper. Pick up where you left off, or start again from the first question."
      >
        <button type="button" onClick={handleResume} className="ed-btn" data-weight="primary">
          Continue where I left off
        </button>
        <button type="button" onClick={handleFreshStart} className="ed-btn" data-weight="secondary">
          Start again
        </button>
      </ExamNotice>
    );
  }

  return (
    // Keyed by account, so a different user from Firebase restarts the mock under that account.
    <PyqMockTestView
      key={uid}
      test={test}
      paperSlug={paperSlug}
      paperLabel={paperLabel}
      uid={uid}
      initialState={choice === "resume" && draft ? draft : undefined}
      trackStart={session.confirmed && settled}
      canSave={session.firebaseUser?.uid === uid}
    />
  );
}
