// PyqMockAnalysisPageClient — sign-in gate, then the user's mock analysis; the copy kept from the last visit shows before Firebase answers (P013)
"use client";

import { useCallback, useState } from "react";
import { PYQ_MOCK_TREND_API_PATH, pyqPaperApiPath } from "@/constants/routes";
import { USER_CACHE } from "@/constants/userCache";
import { authedFetch } from "@/app/cat-prep/lib/authedFetch";
import type { AttemptAnalysis, MockTrendPoint } from "@/app/cat-prep/models/analysis";
import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import { pyqMockResults } from "@/app/cat-prep/lib/pyqMockStore";
import { useStoredResult } from "@/app/cat-prep/lib/useStoredResult";
import { useSignedInData } from "@/app/cat-prep/lib/useSignedInData";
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

/** One paper's analysis (null when it has no mock attempt) and the trend across mocks. */
type AnalysisPayload = { analysis: AttemptAnalysis | null; trend: MockTrendPoint[] };

function isAnalysisPayload(value: unknown): value is AnalysisPayload {
  if (typeof value !== "object" || value === null) return false;
  const { analysis, trend } = value as Record<string, unknown>;
  if (!Array.isArray(trend)) return false;
  if (analysis === null) return true;
  if (typeof analysis !== "object" || analysis === undefined) return false;
  const a = analysis as Record<string, unknown>;
  return typeof a.version === "number" && typeof a.paperSlug === "string";
}

export default function PyqMockAnalysisPageClient({ paperSlug, paperLabel, reviewTest }: Props) {
  const [authError, setAuthError] = useState<string | null>(null);
  const { result } = useStoredResult(pyqMockResults, paperSlug);
  const load = useCallback(async (): Promise<AnalysisPayload> => {
    const [res, trendRes] = await Promise.all([
      authedFetch(pyqPaperApiPath(paperSlug, "analysis")),
      authedFetch(PYQ_MOCK_TREND_API_PATH),
    ]);
    return {
      analysis: res.ok ? ((await res.json()) as AttemptAnalysis | null) : null,
      trend: trendRes.ok ? ((await trendRes.json()) as MockTrendPoint[]) : [],
    };
  }, [paperSlug]);
  const { session, data, failed } = useSignedInData({
    cache: USER_CACHE.pyqAnalysis,
    key: paperSlug,
    load,
    isValid: isAnalysisPayload,
  });
  const analysis = data?.analysis ?? null;

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqAnalysis);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  if (session.status === "unknown" || (session.status === "signed_in" && !data && !failed)) {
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

  if (!analysis) {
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
        trend={data?.trend ?? []}
      />
    </>
  );
}
