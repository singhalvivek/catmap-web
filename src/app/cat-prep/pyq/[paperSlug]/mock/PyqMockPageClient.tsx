// PyqMockPageClient — auth gate; checks for prior attempt, then renders PyqMockTestView or ResultView, for a whole paper or one section
"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { DailyChallengeDraft, DailyTest, DailyChallengeResult } from "@/app/cat-prep/models/dailyChallenge";
import {
  getPyqMockResult,
  getPyqMockDraft,
  clearPyqMockDraft,
} from "@/app/cat-prep/lib/pyqMockStore";
import PyqMockTestView from "./PyqMockTestView";
import ResultView from "@/app/cat-prep/daily-dose/challenge/components/ResultView";
import ExamNotice from "@/app/cat-prep/components/ExamNotice";
import { trackEvent } from "@/app/components/analytics";
import SignInGate from "@/app/cat-prep/components/SignInGate";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import type { MockScope } from "@/lib/mockScope";
import { mockResultLinks } from "./mockResultLinks";
import { useCameFromPlan } from "@/app/cat-prep/lib/useCameFromPlan";

type Props = {
  test: DailyTest;
  scope: MockScope;
  paperLabel: string;
};

type PageStatus = "loading" | "unauthenticated" | "checking" | "ready" | "resume_prompt" | "completed";

export default function PyqMockPageClient({ test, scope, paperLabel }: Props) {
  const { paperSlug, section } = scope;
  const [user, setUser] = useState<User | null>(null);
  const fromPlan = useCameFromPlan();
  const [status, setStatus] = useState<PageStatus>("loading");
  const [priorResult, setPriorResult] = useState<DailyChallengeResult | null>(null);
  const [draft, setDraft] = useState<DailyChallengeDraft | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const landedFired = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setStatus("unauthenticated");
        if (!landedFired.current) {
          landedFired.current = true;
          trackEvent("pyq_mock_landed", { paper_slug: paperSlug, auth_state: "signed_out", resuming_draft: false });
        }
        return;
      }
      setStatus("checking");
      try {
        const result = await getPyqMockResult(nextUser.uid, { paperSlug, section });
        if (result) {
          setPriorResult(result);
          setStatus("completed");
          if (!landedFired.current) {
            landedFired.current = true;
            trackEvent("pyq_mock_landed", { paper_slug: paperSlug, auth_state: "signed_in", resuming_draft: false });
          }
        } else {
          const existingDraft = getPyqMockDraft(nextUser.uid, { paperSlug, section });
          if (existingDraft && existingDraft.testId === test.testId) {
            setDraft(existingDraft);
            setStatus("resume_prompt");
            if (!landedFired.current) {
              landedFired.current = true;
              trackEvent("pyq_mock_landed", { paper_slug: paperSlug, auth_state: "signed_in", resuming_draft: true });
            }
          } else {
            setStatus("ready");
            if (!landedFired.current) {
              landedFired.current = true;
              trackEvent("pyq_mock_landed", { paper_slug: paperSlug, auth_state: "signed_in", resuming_draft: false });
            }
          }
        }
      } catch (err) {
        console.error("[PyqMockPageClient] check failed:", err);
        setStatus("ready");
      }
    });
    return () => unsubscribe();
  }, [paperSlug, section, test.testId]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.pyqMockGate);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  const handleResume = () => {
    trackEvent("pyq_mock_resumed", {
      paper_slug: paperSlug,
      questions_answered: draft ? Object.keys(draft.responses ?? {}).length : 0,
    });
    setStatus("ready");
  };

  const handleFreshStart = () => {
    if (!user) return;
    clearPyqMockDraft(user.uid, scope);
    setDraft(null);
    setStatus("ready");
  };

  if (status === "loading" || status === "checking") {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--paper)" }}
      >
        <p className="ed-muted" style={{ fontSize: 15 }}>Loading…</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <SignInGate
        title="Sign in to take the mock test"
        reason="Your result is saved to your account so you can review it later. You get one attempt per paper."
        test={test}
        error={authError}
        onSignIn={handleLogin}
        backHref="/cat-prep/pyq"
        backLabel="Back to past papers"
      />
    );
  }

  if (status === "completed" && priorResult) {
    return (
      <ResultView
        result={priorResult}
        test={test}
        saveError={false}
        is_returning={true}
        title={paperLabel}
        analyticsEvent="pyq_mock_result_viewed"
        {...mockResultLinks(scope, fromPlan)}
      />
    );
  }

  if (status === "resume_prompt" && draft) {
    return (
      <ExamNotice
        title={scope.section ? `Resume your ${scope.section} sectional?` : "Resume your mock?"}
        reason={`You have an unfinished attempt on this ${scope.section ? "section" : "paper"}. Pick up where you left off, or start again from the first question.`}
      >
        <button type="button" onClick={handleResume} className="ed-btn" data-weight="primary">
          Continue where I left off
        </button>
        <button type="button" onClick={handleFreshStart} className="ed-btn" data-weight="secondary">
          Start again
        </button>
      </ExamNotice>
    );
  }

  return (
    <PyqMockTestView
      test={test}
      scope={scope}
      paperLabel={paperLabel}
      uid={user!.uid}
      initialState={draft ?? undefined}
    />
  );
}
