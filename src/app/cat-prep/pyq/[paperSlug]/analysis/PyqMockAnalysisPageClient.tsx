// PyqMockAnalysisPageClient — sign-in gate, then the user's mock analysis; the copy kept from the last visit shows before Firebase answers (P013)
"use client";

import { useCallback } from "react";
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
import Footer from "@/app/cat-prep/components/Footer";
import MockNoAttempt from "../../MockNoAttempt";
import { useSignInAction } from "@/app/cat-prep/lib/useSignInAction";
import PageLoading from "@/app/cat-prep/components/PageLoading";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { pyqPaperHubPath } from "@/constants/pyqPapers";

type Props = {
  paperSlug: string;
  paperLabel: string;
  reviewTest: DailyTest | null;
};

export default function PyqMockAnalysisPageClient({ paperSlug, paperLabel, reviewTest }: Props) {
  const { error: authError, signing, signIn: handleLogin } = useSignInAction(SIGN_IN_LOCATION.pyqAnalysis);
  const { result } = useStoredResult(pyqMockResults, paperSlug);
  const load = useCallback((user: User) => loadPyqAnalysis(paperSlug, user.uid), [paperSlug]);
  const { session, data, failed } = useSignedInData({
    cache: USER_CACHE.pyqAnalysis,
    key: paperSlug,
    load,
    isValid: isAnalysisPayload,
  });
  const analysis = data?.analysis ?? null;

  if (session.status === "unknown" || (session.status === "signed_in" && !data && !failed)) {
    return <PageLoading />;
  }

  if (session.status === "signed_out") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
        <Header />
        <SignInPanel
          location={SIGN_IN_LOCATION.pyqAnalysis}
          title="Sign in to see your analysis"
          reason="Sit this paper as a timed mock, then see your score section by section, where the marks went and what to fix next. Sign in to start."
          error={authError}
          signing={signing}
          onSignIn={handleLogin}
          backHref={`/cat-prep/pyq/${paperSlug}`}
          backLabel="Read the paper instead"
        />
        <Footer />
      </div>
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
        backHref={pyqPaperHubPath(paperSlug)}
        reviewHref={`/cat-prep/pyq/${paperSlug}/mock/review`}
        reviewTest={reviewTest}
        result={result}
        trend={data?.trend ?? []}
      />
    </>
  );
}
