// PyqMockAnalysisPageClient — sign-in gate, then the user's mock analysis; the copy kept from the last visit shows before Firebase answers (P013)
"use client";

import { useCallback, useState } from "react";
import type { User } from "firebase/auth";
import { USER_CACHE } from "@/constants/userCache";
import { isAnalysisPayload, loadPyqAnalysis } from "@/app/cat-prep/lib/pyqAnalysisPayload";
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

export default function PyqMockAnalysisPageClient({ paperSlug, paperLabel, reviewTest }: Props) {
  const [authError, setAuthError] = useState<string | null>(null);
  const { result } = useStoredResult(pyqMockResults, paperSlug);
  const load = useCallback((user: User) => loadPyqAnalysis(paperSlug, user.uid), [paperSlug]);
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
