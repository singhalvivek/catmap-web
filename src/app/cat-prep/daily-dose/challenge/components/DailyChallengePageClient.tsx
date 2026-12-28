// DailyChallengePageClient — sign-in gate, then today's result, the resume prompt or the test; shown from what this device knows before Firebase answers (P013)
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DailyTest } from "../../../models/dailyChallenge";
import {
  dailyChallengeResults,
  getDailyChallengeDraft,
  clearDailyChallengeDraft,
} from "../../../lib/dailyChallengeStore";
import { useStoredResult } from "../../../lib/useStoredResult";
import { attemptScreen, landedState, type DraftChoice } from "../../../lib/attemptScreen";
import TestView from "./TestView";
import NoChallengeTodayView from "./NoChallengeTodayView";
import ResultView from "./ResultView";
import { trackEvent } from "@/app/components/analytics";
import SignInGate from "../../../components/SignInGate";
import ExamNotice from "../../../components/ExamNotice";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest | null;
  date: string;
};

const LOADING = (
  <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
    <p className="ed-muted" style={{ fontSize: 15 }}>Loading…</p>
  </div>
);

export default function DailyChallengePageClient({ test, date }: Props) {
  const { session, result: priorResult, settled } = useStoredResult(dailyChallengeResults, date);
  const uid = session.user?.uid ?? null;
  // Tied to the account it was made for: if Firebase answers with someone else, they are asked.
  const [picked, setPicked] = useState<{ uid: string; choice: DraftChoice } | null>(null);
  const choice = picked !== null && picked.uid === uid ? picked.choice : null;
  const [authError, setAuthError] = useState<string | null>(null);
  const landedFired = useRef(false);

  const storedDraft = useMemo(() => (uid ? getDailyChallengeDraft(uid, date) : null), [uid, date]);
  const draft = storedDraft && test && storedDraft.testId === test.testId ? storedDraft : null;
  const screen = attemptScreen({
    status: session.status,
    hasTest: test !== null,
    hasResult: priorResult !== null,
    hasDraft: draft !== null,
    choice,
  });

  // Once, with the final state: after Firebase has answered and the result is known, so a
  // remembered user whose session has ended is counted as signed out, not signed in.
  useEffect(() => {
    if (landedFired.current || !session.confirmed || !settled || screen === "loading") return;
    landedFired.current = true;
    trackEvent("daily_challenge_landed", { challenge_date: date, ...landedState(screen, draft !== null) });
  }, [session.confirmed, settled, screen, date, draft]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.dailyChallengeGate);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  const handleResume = () => {
    trackEvent("daily_challenge_resumed", {
      challenge_date: date,
      questions_answered: draft ? Object.keys(draft.responses ?? {}).length : 0,
    });
    if (uid) setPicked({ uid, choice: "resume" });
  };

  const handleFreshStart = () => {
    if (!uid) return;
    // Deleted only for Firebase's own user. Before it has answered, the fresh test's first
    // autosave (once Firebase confirms this user) overwrites the draft, and a remembered user
    // who turns out to be someone else keeps theirs.
    if (session.firebaseUser?.uid === uid) clearDailyChallengeDraft(uid, date);
    setPicked({ uid, choice: "fresh" });
  };

  // Only while hydrating: from the next render the remembered user (or nobody) is known.
  if (screen === "loading") return LOADING;

  if (screen === "sign_in" || !uid) {
    return (
      <SignInGate
        title="Sign in to take the challenge"
        reason="Your results are saved to your account so you can review them later."
        test={test}
        error={authError}
        onSignIn={handleLogin}
        backHref="/cat-prep/daily-dose"
        backLabel="Back to Daily Dose"
      />
    );
  }

  if (!test) {
    return <NoChallengeTodayView date={date} />;
  }

  if (screen === "result" && priorResult) {
    return (
      <ResultView
        result={priorResult}
        test={test}
        saveError={false}
        is_returning={true}
        reviewHref={`/cat-prep/daily-dose/challenge/review?date=${encodeURIComponent(date)}`}
      />
    );
  }

  if (screen === "resume") {
    return (
      <ExamNotice
        title="Resume your attempt?"
        reason="You have an unfinished attempt from earlier today. Pick up where you left off, or start again from the first question."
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

  // Keyed by account, so if Firebase answers with someone other than the remembered user the
  // test restarts under the right one rather than carrying the first one's answers over.
  return (
    <TestView
      key={uid}
      test={test}
      date={date}
      uid={uid}
      initialState={choice === "resume" && draft ? draft : undefined}
      trackStart={session.confirmed && settled}
      canSave={session.firebaseUser?.uid === uid}
    />
  );
}
