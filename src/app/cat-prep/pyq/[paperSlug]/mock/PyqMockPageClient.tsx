// PyqMockPageClient — sign-in gate, then the paper's result, the resume prompt or the mock; shown from what this device knows before Firebase answers (P013)
"use client";

import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import {
  pyqMockResults,
  getPyqMockDraft,
  clearPyqMockDraft,
} from "@/app/cat-prep/lib/pyqMockStore";
import { useAttemptPage, type AttemptPageConfig } from "@/app/cat-prep/lib/useAttemptPage";
import PyqMockTestView from "./PyqMockTestView";
import ResultView from "@/app/cat-prep/daily-dose/challenge/components/ResultView";
import ExamNotice from "@/app/cat-prep/components/ExamNotice";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import PageLoading from "@/app/cat-prep/components/PageLoading";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
};

const ATTEMPT_PAGE: AttemptPageConfig = {
  results: pyqMockResults,
  drafts: { get: getPyqMockDraft, clear: clearPyqMockDraft },
  signInLocation: SIGN_IN_LOCATION.pyqMockGate,
  events: { landed: ANALYTICS_EVENT.pyqMockLanded, resumed: ANALYTICS_EVENT.pyqMockResumed, idParam: "paper_slug" },
};

export default function PyqMockPageClient({ test, paperSlug, paperLabel }: Props) {
  const { uid, screen, priorResult, signIn, resume, startFresh, testView } = useAttemptPage(
    ATTEMPT_PAGE,
    paperSlug,
    test.testId
  );

  // Only while hydrating: from the next render the remembered user (or nobody) is known.
  if (screen === "loading") return <PageLoading />;

  if (screen === "sign_in" || !uid) {
    return (
      <SignInGate
        location={ATTEMPT_PAGE.signInLocation}
        title="Sign in to take the mock test"
        reason="Your result is saved to your account so you can review it later. You get one attempt per paper."
        test={test}
        error={signIn.error}
        signing={signIn.signing}
        onSignIn={signIn.signIn}
        backHref="/cat-prep/pyq"
        backLabel="Back to past papers"
      />
    );
  }

  if (screen === "result" && priorResult) {
    return (
      <ResultView
        result={priorResult}
        test={test}
        saveError={false}
        is_returning={true}
        title={paperLabel}
        backHref="/cat-prep/pyq"
        backLabel="Back to past papers"
        analyticsEvent="pyq_mock_result_viewed"
        analysisHref={`/cat-prep/pyq/${paperSlug}/analysis`}
        reviewHref={`/cat-prep/pyq/${paperSlug}/mock/review`}
      />
    );
  }

  if (screen === "resume") {
    return (
      <ExamNotice
        title="Resume your mock?"
        reason="You have an unfinished attempt on this paper. Pick up where you left off, or start again from the first question."
      >
        <button type="button" onClick={resume} className="ed-btn" data-weight="primary">
          Continue where I left off
        </button>
        <button type="button" onClick={startFresh} className="ed-btn" data-weight="secondary">
          Start again
        </button>
      </ExamNotice>
    );
  }

  return (
    // Keyed by account, so a different user from Firebase restarts the mock under that account.
    <PyqMockTestView
      key={uid}
      test={test}
      paperSlug={paperSlug}
      paperLabel={paperLabel}
      uid={uid}
      {...testView}
    />
  );
}
