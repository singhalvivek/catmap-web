// DailyChallengeReviewPageClient — sign-in gate, then the saved challenge result in ReviewTestView
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { DailyTest, DailyChallengeResult } from "@/app/cat-prep/models/dailyChallenge";
import { getDailyChallengeResult } from "@/app/cat-prep/lib/dailyChallengeStore";
import ReviewTestView from "@/app/cat-prep/daily-dose/challenge/components/ReviewTestView";
import { signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import ChallengeNotice from "@/app/cat-prep/daily-dose/ChallengeNotice";

type Props = {
  test: DailyTest;
  date: string;
};

type PageStatus = "loading" | "unauthenticated" | "checking" | "no_result" | "ready";

export default function DailyChallengeReviewPageClient({ test, date }: Props) {
  const [status, setStatus] = useState<PageStatus>("loading");
  const [result, setResult] = useState<DailyChallengeResult | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser: User | null) => {
      if (!nextUser) {
        setStatus("unauthenticated");
        return;
      }
      setStatus("checking");
      try {
        const stored = await getDailyChallengeResult(nextUser.uid, date);
        if (stored) {
          setResult(stored);
          setStatus("ready");
        } else {
          setStatus("no_result");
        }
      } catch (err) {
        console.error("[DailyChallengeReviewPageClient] check failed:", err);
        setStatus("no_result");
      }
    });
    return () => unsubscribe();
  }, [date]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.dailyChallengeReview);
    } catch {
      setAuthError("Could not sign in. Please try again.");
    }
  };

  if (status === "loading" || status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <p className="ed-muted text-sm">Loading…</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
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

  if (status === "no_result") {
    return (
      <ChallengeNotice
        title="No attempt to review yet"
        reason="Finish this challenge first, then every question opens here with its answer and explanation."
      >
        <Link href="/cat-prep/daily-dose/challenge" className="ed-btn" data-weight="primary">
          Take the challenge
        </Link>
        <Link href="/cat-prep/daily-dose" className="ed-btn" data-weight="quiet">
          Back to Daily Dose
        </Link>
      </ChallengeNotice>
    );
  }

  return (
    <ReviewTestView
      test={test}
      result={result!}
      title="Daily Challenge · Review"
      backHref="/cat-prep/daily-dose/challenge"
    />
  );
}
