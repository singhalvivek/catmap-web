// PyqMockReviewPageClient — sign-in gate, then the saved mock result in ReviewTestView; this device's copy shows before Firebase answers (P013)
"use client";

import { useState } from "react";
import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import { pyqMockResults } from "@/app/cat-prep/lib/pyqMockStore";
import { useStoredResult } from "@/app/cat-prep/lib/useStoredResult";
import ReviewTestView from "@/app/cat-prep/daily-dose/challenge/components/ReviewTestView";
import Header from "@/app/cat-prep/components/Header";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import MockNoAttempt from "../../../MockNoAttempt";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
};

export default function PyqMockReviewPageClient({ test, paperSlug, paperLabel }: Props) {
  const { session, result, settled } = useStoredResult(pyqMockResults, paperSlug);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqMockReview);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  if (!result && !settled) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <p className="text-ink-faint text-sm">Loading…</p>
      </div>
    );
  }

  if (session.status === "signed_out") {
    return (
      <>
        <Header />
        <SignInPanel
          title="Sign in to review your mock"
          reason="Your answers from this paper's mock are saved to your account, so you can go back through every question with its solution."
          error={authError}
          onSignIn={handleLogin}
          backHref={`/cat-prep/pyq/${paperSlug}`}
          backLabel="Read the paper instead"
        />
      </>
    );
  }

  if (!result) {
    return (
      <>
        <Header />
        <MockNoAttempt
          paperSlug={paperSlug}
          reason="Finish this paper as a timed mock and you can review every answer here."
        />
      </>
    );
  }

  return (
    <ReviewTestView
      test={test}
      result={result}
      title={`${paperLabel} · Review`}
      backHref={`/cat-prep/pyq/${paperSlug}/mock`}
    />
  );
}
