// DailyChallengeReviewPageClient — sign-in gate, then the saved challenge result in ReviewTestView; this device's copy shows before Firebase answers (P013)
"use client";

import { useState } from "react";
import Link from "next/link";
import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import { dailyChallengeResults } from "@/app/cat-prep/lib/dailyChallengeStore";
import { useStoredResult } from "@/app/cat-prep/lib/useStoredResult";
import ReviewTestView from "@/app/cat-prep/daily-dose/challenge/components/ReviewTestView";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import ExamNotice from "@/app/cat-prep/components/ExamNotice";

type Props = {
  test: DailyTest;
  date: string;
};

export default function DailyChallengeReviewPageClient({ test, date }: Props) {
  const { session, result, settled } = useStoredResult(dailyChallengeResults, date);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.dailyChallengeReview);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  if (!result && !settled) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <p className="ed-muted text-sm">Loading…</p>
      </div>
    );
  }

  if (session.status === "signed_out") {
    return (
      <SignInGate
        title="Sign in to see your review"
        reason="Your attempt is saved to your account, with every answer and its explanation."
        test={null}
        error={authError}
        onSignIn={handleLogin}
        backHref="/cat-prep/daily-dose"
        backLabel="Back to Daily Dose"
      />
    );
  }

  if (!result) {
    return (
      <ExamNotice
        title="No attempt to review yet"
        reason="Finish this challenge first, then every question opens here with its answer and explanation."
      >
        <Link href="/cat-prep/daily-dose/challenge" className="ed-btn" data-weight="primary">
          Take the challenge
        </Link>
        <Link href="/cat-prep/daily-dose" className="ed-btn" data-weight="quiet">
          Back to Daily Dose
        </Link>
      </ExamNotice>
    );
  }

  return (
    <ReviewTestView
      test={test}
      result={result}
      title="Daily Challenge · Review"
      backHref="/cat-prep/daily-dose/challenge"
    />
  );
}
