// DailyChallengeReviewPageClient — auth gate; fetches the saved challenge result and renders ReviewTestView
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
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <div style={{ maxWidth: 360, textAlign: "center", padding: "32px 24px" }}>
          <h2 className="font-extrabold" style={{ fontSize: 22, marginBottom: 8, color: "var(--ink)" }}>
            Sign in to view your review
          </h2>
          <button
            type="button"
            onClick={handleLogin}
            className="font-bold w-full"
            style={{
              padding: "12px 24px",
              background: "var(--ink)",
              color: "var(--paper)",
              border: "none",
              fontSize: 15,
              cursor: "pointer",
              fontFamily: "inherit",
              marginTop: 12,
            }}
          >
            Login with Google
          </button>
          {authError && <p className="text-xs mt-3" style={{ color: "var(--wrong-text)" }}>{authError}</p>}
        </div>
      </div>
    );
  }

  if (status === "no_result") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <div style={{ maxWidth: 360, textAlign: "center", padding: "32px 24px" }}>
          <h2 className="font-extrabold" style={{ fontSize: 22, marginBottom: 8, color: "var(--ink)" }}>
            No attempt found
          </h2>
          <p className="ed-muted" style={{ fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
            You need to complete this challenge before you can review it.
          </p>
          <Link
            href="/cat-prep/daily-dose/challenge"
            className="font-bold"
            style={{
              display: "inline-block",
              padding: "12px 24px",
              background: "var(--ink)",
              color: "var(--paper)",
              fontSize: 14,
              textDecoration: "none",
            }}
          >
            Take the Challenge →
          </Link>
        </div>
      </div>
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
