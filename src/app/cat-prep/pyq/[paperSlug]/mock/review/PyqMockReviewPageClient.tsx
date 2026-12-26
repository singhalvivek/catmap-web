// PyqMockReviewPageClient — auth gate; fetches the saved mock result and renders ReviewTestView
"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { DailyTest, DailyChallengeResult } from "@/app/cat-prep/models/dailyChallenge";
import { getPyqMockResult } from "@/app/cat-prep/lib/pyqMockStore";
import ReviewTestView from "@/app/cat-prep/daily-dose/challenge/components/ReviewTestView";
import Header from "@/app/cat-prep/components/Header";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import MockNoAttempt from "../../../MockNoAttempt";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { mockPageHref, type MockScope } from "@/lib/mockScope";

type Props = {
  test: DailyTest;
  scope: MockScope;
  paperLabel: string;
};

type PageStatus = "loading" | "unauthenticated" | "checking" | "no_result" | "ready";

export default function PyqMockReviewPageClient({ test, scope, paperLabel }: Props) {
  const { paperSlug, section } = scope;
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
        const stored = await getPyqMockResult(nextUser.uid, { paperSlug, section });
        if (stored) {
          setResult(stored);
          setStatus("ready");
        } else {
          setStatus("no_result");
        }
      } catch (err) {
        console.error("[PyqMockReviewPageClient] check failed:", err);
        setStatus("no_result");
      }
    });
    return () => unsubscribe();
  }, [paperSlug, section]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqMockReview);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  if (status === "loading" || status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <p className="text-ink-faint text-sm">Loading…</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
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

  if (status === "no_result") {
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
      result={result!}
      title={`${paperLabel} · Review`}
      backHref={mockPageHref(scope)}
    />
  );
}
