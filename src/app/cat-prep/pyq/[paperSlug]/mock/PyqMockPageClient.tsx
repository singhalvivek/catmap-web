// PyqMockPageClient — sign-in gate, then the paper's result, the resume prompt, an XAT paper's rules or the mock; shown from what this device knows before Firebase answers (P013)
"use client";

import { useState } from "react";
import type { DailyTest } from "@/app/cat-prep/models/dailyChallenge";
import {
  pyqMockResults,
  getPyqMockDraft,
  clearPyqMockDraft,
} from "@/app/cat-prep/lib/pyqMockStore";
import { useAttemptPage, type AttemptPageConfig } from "@/app/cat-prep/lib/useAttemptPage";
import { hasFreeNavigation, testTimeLimitSeconds } from "@/app/cat-prep/lib/sectionedTestTiming";
import PyqMockTestView from "./PyqMockTestView";
import ResultView from "@/app/cat-prep/daily-dose/challenge/components/ResultView";
import ExamNotice from "@/app/cat-prep/components/ExamNotice";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import PageLoading from "@/app/cat-prep/components/PageLoading";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { pyqPaperHubPath } from "@/constants/pyqPapers";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
  /** An XAT paper's marking; such a paper's rules are shown before its clock starts. */
  markingNote?: string;
};

const ATTEMPT_PAGE: AttemptPageConfig = {
  results: pyqMockResults,
  drafts: { get: getPyqMockDraft, clear: clearPyqMockDraft },
  signInLocation: SIGN_IN_LOCATION.pyqMockGate,
  events: { landed: ANALYTICS_EVENT.pyqMockLanded, resumed: ANALYTICS_EVENT.pyqMockResumed, idParam: "paper_slug" },
};

// "VALR, DM and QADI"
function sectionList(test: DailyTest): string {
  const names = test.sections.map((s) => s.name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join("");
}

// The one clock and the marking, read before a fresh start: XAT runs on rules a CAT taker does not expect.
function rulesLine(test: DailyTest, markingNote: string): string {
  const minutes = Math.round(testTimeLimitSeconds(test) / 60);
  const questions = test.sections.reduce((n, s) => n + s.questions.length, 0);
  return `${minutes} minutes for all ${questions} questions on one clock: move between ${sectionList(test)} whenever you like. Your answers are submitted when the time runs out. ${markingNote}`;
}

export default function PyqMockPageClient({ test, paperSlug, paperLabel, markingNote }: Props) {
  const { uid, screen, priorResult, signIn, resume, startFresh, testView } = useAttemptPage(
    ATTEMPT_PAGE,
    paperSlug,
    test.testId
  );
  const [rulesRead, setRulesRead] = useState(false);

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
        backHref={pyqPaperHubPath(paperSlug)}
        backLabel="Back to past papers"
        markingNote={markingNote}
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
        backHref={pyqPaperHubPath(paperSlug)}
        backLabel="Back to past papers"
        analyticsEvent="pyq_mock_result_viewed"
        analysisHref={`/cat-prep/pyq/${paperSlug}/analysis`}
        reviewHref={`/cat-prep/pyq/${paperSlug}/mock/review`}
        markingNote={markingNote}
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

  // A resumed attempt has seen the rules already and its clock is running.
  if (markingNote && hasFreeNavigation(test) && !rulesRead && !testView.initialState) {
    return (
      <ExamNotice title={`${paperLabel} mock`} reason={rulesLine(test, markingNote)}>
        <button type="button" onClick={() => setRulesRead(true)} className="ed-btn" data-weight="primary">
          Start the clock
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
      markingNote={markingNote}
      uid={uid}
      {...testView}
    />
  );
}
