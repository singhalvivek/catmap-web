// PyqMockReviewPageClient — sign-in gate, then the saved mock result in ReviewTestView; this device's copy shows before Firebase answers (P013)
"use client";

import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import { pyqMockResults } from "@/app/cat-prep/lib/pyqMockStore";
import { useReviewPage } from "@/app/cat-prep/lib/useReviewPage";
import ReviewTestView from "@/app/cat-prep/daily-dose/challenge/components/ReviewTestView";
import Header from "@/app/cat-prep/components/Header";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import PageLoading from "@/app/cat-prep/components/PageLoading";
import MockNoAttempt from "../../../MockNoAttempt";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
};

export default function PyqMockReviewPageClient({ test, paperSlug, paperLabel }: Props) {
  const { screen, result, signIn } = useReviewPage(pyqMockResults, paperSlug, SIGN_IN_LOCATION.pyqMockReview);

  if (screen === "loading") return <PageLoading />;

  if (screen === "sign_in") {
    return (
      <>
        <Header />
        <SignInPanel
          title="Sign in to review your mock"
          reason="Your answers from this paper's mock are saved to your account, so you can go back through every question with its solution."
          error={signIn.error}
          onSignIn={signIn.signIn}
          backHref={`/cat-prep/pyq/${paperSlug}`}
          backLabel="Read the paper instead"
        />
      </>
    );
  }

  if (screen === "no_result" || !result) {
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
