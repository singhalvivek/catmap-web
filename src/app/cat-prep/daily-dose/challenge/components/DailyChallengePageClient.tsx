// DailyChallengePageClient — sign-in gate, then today's result, the resume prompt or the test; shown from what this device knows before Firebase answers (P013)
"use client";

import type { DailyTest } from "../../../models/dailyChallenge";
import {
  dailyChallengeResults,
  getDailyChallengeDraft,
  clearDailyChallengeDraft,
} from "../../../lib/dailyChallengeStore";
import { useAttemptPage, type AttemptPageConfig } from "../../../lib/useAttemptPage";
import TestView from "./TestView";
import NoChallengeTodayView from "./NoChallengeTodayView";
import ResultView from "./ResultView";
import SignInGate from "../../../components/SignInGate";
import ExamNotice from "../../../components/ExamNotice";
import PageLoading from "../../../components/PageLoading";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest | null;
  date: string;
};

const ATTEMPT_PAGE: AttemptPageConfig = {
  results: dailyChallengeResults,
  drafts: { get: getDailyChallengeDraft, clear: clearDailyChallengeDraft },
  signInLocation: SIGN_IN_LOCATION.dailyChallengeGate,
  events: {
    landed: ANALYTICS_EVENT.dailyChallengeLanded,
    resumed: ANALYTICS_EVENT.dailyChallengeResumed,
    idParam: "challenge_date",
  },
};

export default function DailyChallengePageClient({ test, date }: Props) {
  const { uid, screen, priorResult, signIn, resume, startFresh, testView } = useAttemptPage(
    ATTEMPT_PAGE,
    date,
    test?.testId ?? null
  );

  // Only while hydrating: from the next render the remembered user (or nobody) is known.
  if (screen === "loading") return <PageLoading />;

  if (screen === "sign_in" || !uid) {
    return (
      <SignInGate
        location={ATTEMPT_PAGE.signInLocation}
        title="Sign in to take the challenge"
        reason="Your results are saved to your account so you can review them later."
        test={test}
        error={signIn.error}
        signing={signIn.signing}
        onSignIn={signIn.signIn}
        backHref="/cat-prep/daily-dose"
        backLabel="Back to Daily Dose"
      />
    );
  }

  if (!test) {
    return <NoChallengeTodayView date={date} />;
  }

  if (screen === "result" && priorResult) {
    return (
      <ResultView
        result={priorResult}
        test={test}
        saveError={false}
        is_returning={true}
        reviewHref={`/cat-prep/daily-dose/challenge/review?date=${encodeURIComponent(date)}`}
      />
    );
  }

  if (screen === "resume") {
    return (
      <ExamNotice
        title="Resume your attempt?"
        reason="You have an unfinished attempt from earlier today. Pick up where you left off, or start again from the first question."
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

  // Keyed by account, so if Firebase answers with someone other than the remembered user the
  // test restarts under the right one rather than carrying the first one's answers over.
  return <TestView key={uid} test={test} date={date} uid={uid} {...testView} />;
}
