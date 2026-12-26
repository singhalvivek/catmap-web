// PyqMockAnalysisPageClient — auth gate; fetches the user's stored mock analysis and renders it
"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { PYQ_MOCK_TREND_API_PATH, pyqPaperApiPath } from "@/constants/routes";
import { authedFetch } from "@/app/cat-prep/lib/authedFetch";
import type { AttemptAnalysis, MockTrendPoint } from "@/app/cat-prep/models/analysis";
import type { DailyTest, DailyChallengeResult } from "@/app/cat-prep/models/dailyChallenge";
import { getPyqMockResult } from "@/app/cat-prep/lib/pyqMockStore";
import AnalysisView from "@/app/cat-prep/daily-dose/challenge/components/AnalysisView";
import Header from "@/app/cat-prep/components/Header";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import MockNoAttempt from "../../MockNoAttempt";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  paperSlug: string;
  paperLabel: string;
  reviewTest: DailyTest | null;
};

type PageStatus = "loading" | "unauthenticated" | "checking" | "no_result" | "ready";

export default function PyqMockAnalysisPageClient({ paperSlug, paperLabel, reviewTest }: Props) {
  const [status, setStatus] = useState<PageStatus>("loading");
  const [analysis, setAnalysis] = useState<AttemptAnalysis | null>(null);
  const [result, setResult] = useState<DailyChallengeResult | null>(null);
  const [trend, setTrend] = useState<MockTrendPoint[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser: User | null) => {
      if (!nextUser) {
        setStatus("unauthenticated");
        return;
      }
      setStatus("checking");
      try {
        const [res, storedResult, trendRes] = await Promise.all([
          authedFetch(pyqPaperApiPath(paperSlug, "analysis")),
          getPyqMockResult(nextUser.uid, { paperSlug, section: null }),
          authedFetch(PYQ_MOCK_TREND_API_PATH),
        ]);
        const data: AttemptAnalysis | null = res.ok ? await res.json() : null;
        setResult(storedResult);
        setTrend(trendRes.ok ? await trendRes.json() : []);
        if (data) {
          setAnalysis(data);
          setStatus("ready");
        } else {
          setStatus("no_result");
        }
      } catch (err) {
        console.error("[PyqMockAnalysisPageClient] fetch failed:", err);
        setStatus("no_result");
      }
    });
    return () => unsubscribe();
  }, [paperSlug]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqAnalysis);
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
          title="Sign in to see your analysis"
          reason="Your mock score, section by section, with where the marks went and what to fix next, is saved to your account."
          error={authError}
          onSignIn={handleLogin}
          backHref={`/cat-prep/pyq/${paperSlug}`}
          backLabel="Read the paper instead"
        />
      </>
    );
  }

  if (status === "no_result" || !analysis) {
    return (
      <>
        <Header />
        <MockNoAttempt
          paperSlug={paperSlug}
          reason="Sit this paper as a timed mock and its analysis appears here."
        />
      </>
    );
  }

  return (
    <>
      <Header />
      <AnalysisView
        analysis={analysis}
        paperLabel={paperLabel}
        backHref="/cat-prep/pyq"
        reviewHref={`/cat-prep/pyq/${paperSlug}/mock/review`}
        reviewTest={reviewTest}
        result={result}
        trend={trend}
      />
    </>
  );
}
