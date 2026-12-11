// PyqMockAnalysisPageClient — auth gate; fetches the user's stored mock analysis and renders it
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { AttemptAnalysis, MockTrendPoint } from "@/app/cat-prep/models/analysis";
import type { DailyTest, DailyChallengeResult } from "@/app/cat-prep/models/dailyChallenge";
import { getPyqMockResult } from "@/app/cat-prep/lib/pyqMockStore";
import AnalysisView from "@/app/cat-prep/daily-dose/challenge/components/AnalysisView";
import Header from "@/app/cat-prep/components/Header";
import { signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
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
          fetch(`/api/pyq/${encodeURIComponent(paperSlug)}/analysis?uid=${encodeURIComponent(nextUser.uid)}`),
          getPyqMockResult(nextUser.uid, paperSlug),
          fetch(`/api/pyq/mock/trend?uid=${encodeURIComponent(nextUser.uid)}`),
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
    } catch {
      setAuthError("Could not sign in. Please try again.");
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
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <div style={{ maxWidth: 360, textAlign: "center", padding: "32px 24px" }}>
          <h2 className="font-extrabold text-ink" style={{ fontSize: 22, marginBottom: 8 }}>
            Sign in to view your analysis
          </h2>
          <button
            type="button"
            onClick={handleLogin}
            className="font-bold text-paper w-full"
            style={{ padding: "12px 24px", background: "var(--ink)", border: "none", fontSize: 15, cursor: "pointer", fontFamily: "inherit", marginTop: 12 }}
          >
            Login with Google
          </button>
          {authError && <p className="text-wrong-text text-xs mt-3">{authError}</p>}
        </div>
      </div>
      </>
    );
  }

  if (status === "no_result" || !analysis) {
    return (
      <>
        <Header />
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
        <div style={{ maxWidth: 360, textAlign: "center", padding: "32px 24px" }}>
          <h2 className="font-extrabold text-ink" style={{ fontSize: 22, marginBottom: 8 }}>
            No attempt found
          </h2>
          <p className="text-ink-faint" style={{ fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
            Take this mock test and your analysis will appear here.
          </p>
          <Link
            href={`/cat-prep/pyq/${paperSlug}/mock`}
            className="font-bold text-paper"
            style={{ display: "inline-block", padding: "12px 24px", background: "var(--ink)", fontSize: 14, textDecoration: "none" }}
          >
            Take the Mock Test →
          </Link>
        </div>
      </div>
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
