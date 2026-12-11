// DailyChallengePageClient — auth gate; checks for prior attempt, then renders TestView or ResultView
"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { DailyChallengeDraft, DailyTest, DailyChallengeResult } from "../../../models/dailyChallenge";
import {
  getDailyChallengeResult,
  getDailyChallengeDraft,
  clearDailyChallengeDraft,
} from "../../../lib/dailyChallengeStore";
import TestView from "./TestView";
import NoChallengeTodayView from "./NoChallengeTodayView";
import ResultView from "./ResultView";
import { trackEvent } from "@/app/components/analytics";
import SignInGate from "../../../components/SignInGate";
import { signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

type Props = {
  test: DailyTest | null;
  date: string;
};

type PageStatus = "loading" | "unauthenticated" | "checking" | "ready" | "resume_prompt" | "completed";

export default function DailyChallengePageClient({ test, date }: Props) {
  const [user, setUser] = useState<User | null>(null);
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
          trackEvent("daily_challenge_landed", { challenge_date: date, auth_state: "signed_out", resuming_draft: false });
        }
        return;
      }
      setStatus("checking");
      try {
        const result = await getDailyChallengeResult(nextUser.uid, date);
        if (result) {
          setPriorResult(result);
          setStatus("completed");
          if (!landedFired.current) {
            landedFired.current = true;
            trackEvent("daily_challenge_landed", { challenge_date: date, auth_state: "signed_in", resuming_draft: false });
          }
        } else if (test) {
          const existingDraft = getDailyChallengeDraft(nextUser.uid, date);
          if (existingDraft && existingDraft.testId === test.testId) {
            setDraft(existingDraft);
            setStatus("resume_prompt");
            if (!landedFired.current) {
              landedFired.current = true;
              trackEvent("daily_challenge_landed", { challenge_date: date, auth_state: "signed_in", resuming_draft: true });
            }
          } else {
            setStatus("ready");
            if (!landedFired.current) {
              landedFired.current = true;
              trackEvent("daily_challenge_landed", { challenge_date: date, auth_state: "signed_in", resuming_draft: false });
            }
          }
        } else {
          setStatus("ready");
          if (!landedFired.current) {
            landedFired.current = true;
            trackEvent("daily_challenge_landed", { challenge_date: date, auth_state: "no_challenge_today", resuming_draft: false });
          }
        }
      } catch (err) {
        console.error("[DailyChallengePageClient] check failed:", err);
        setStatus("ready");
      }
    });
    return () => unsubscribe();
  }, [date, test]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.dailyChallengeGate);
    } catch {
      setAuthError("Could not sign in. Please try again.");
    }
  };

  const handleResume = () => {
    trackEvent("daily_challenge_resumed", {
      challenge_date: date,
      questions_answered: draft ? Object.keys(draft.responses ?? {}).length : 0,
    });
    setStatus("ready");
  };

  const handleFreshStart = () => {
    if (!user) return;
    clearDailyChallengeDraft(user.uid, date);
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
        title="Sign in to take the challenge"
        reason="Your results are saved to your account so you can review them later."
        test={test}
        error={authError}
        onSignIn={handleLogin}
        backHref="/cat-prep/daily-dose"
        backLabel="Back to Daily Dose"
      />
    );
  }

  if (!test) {
    return <NoChallengeTodayView date={date} />;
  }

  if (status === "completed" && priorResult) {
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

  if (status === "resume_prompt" && draft && test) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--paper)" }}
      >
        <div style={{ maxWidth: 400, width: "100%", padding: "32px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 44, marginBottom: 16 }}>📋</div>
          <h2
            className="font-extrabold"
            style={{ fontSize: 22, marginBottom: 8, color: "var(--ink)" }}
          >
            Resume your attempt?
          </h2>
          <p className="ed-muted" style={{ fontSize: 14, marginBottom: 28, lineHeight: 1.6 }}>
            You have an unfinished attempt from earlier today. Pick up where you left off, or start
            fresh from the beginning.
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleResume}
              className="font-bold w-full"
              style={{
                padding: "12px 24px",
                background: "var(--ink)",
                color: "var(--paper)",
                border: "none",
                fontSize: 15,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Continue where I left off →
            </button>
            <button
              type="button"
              onClick={handleFreshStart}
              className="font-semibold w-full"
              style={{
                padding: "12px 24px",
                background: "var(--paper-sunk)",
                color: "var(--ink-faint)",
                border: "1.5px solid var(--rule-firm)",
                fontSize: 14,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Start fresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <TestView test={test} date={date} uid={user!.uid} initialState={draft ?? undefined} />;
}
