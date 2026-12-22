// DailyChallengeCard — today's set on Daily Dose, its sections as line bullets: pending / absent / login / cta / done
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getDailyChallengeResult } from "../lib/dailyChallengeStore";
import type { DailyChallengeResult, DailyTest } from "../models/dailyChallenge";
import { getTodayIST, formatISTDateLong, formatDuration } from "@/lib/dateIST";
import { useIsHydrated } from "../lib/useIsHydrated";
import { trackEvent } from "@/app/components/analytics";
import DailyDoseCardShell, {
  DailyDoseCardRow,
  DailyDoseCardSkeleton,
} from "./DailyDoseCardShell";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import LineBullet from "@/app/components/LineBullet";
import { subjectIdForSection } from "../lib/sectionSubject";

type CardStatus = "pending" | "absent" | "login" | "cta" | "done";

/** What today's set holds, read from the same response that says whether there is one. */
type TodaySet = {
  testId: string;
  source: string | null;
  sections: { name: string; questions: number; seconds: number }[];
};

function summarise(test: DailyTest): TodaySet {
  return {
    testId: test.testId,
    source: test.source ?? null,
    sections: test.sections.map((s) => ({
      name: s.name,
      questions: s.questions.length,
      seconds: s.timeLimitSeconds,
    })),
  };
}

/** A section's name as its line bullet when it is a CAT section, as plain text otherwise. */
function SectionMark({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const subjectId = subjectIdForSection(name);
  return subjectId ? (
    <LineBullet subjectId={subjectId} size={size} />
  ) : (
    <span className="nk-dd-today__section-name">{name}</span>
  );
}

/** Today's sections as a line each: bullet, questions, minutes; then where they came from. */
function SetSummary({ set }: { set: TodaySet }) {
  return (
    <div className="nk-dd-today__set">
      <ul className="nk-dd-today__sections">
        {set.sections.map((section) => (
          <li key={section.name}>
            <SectionMark name={section.name} size="lg" />
            <span className="nk-dd-today__figs">
              {section.questions} {section.questions === 1 ? "question" : "questions"} &middot;{" "}
              {Math.round(section.seconds / 60)} min
            </span>
          </li>
        ))}
      </ul>
      {set.source && <p className="nk-dd-today__source">From the {set.source} paper</p>}
    </div>
  );
}

/** A signed figure reads by sign, not by hue alone: zero is neither right nor wrong. */
function signState(value: number): string {
  if (value > 0) return "correct";
  if (value < 0) return "wrong";
  return "inert";
}

export default function DailyChallengeCard() {
  const [cardStatus, setCardStatus] = useState<CardStatus>("pending");
  const [result, setResult] = useState<DailyChallengeResult | null>(null);
  const [todaySet, setTodaySet] = useState<TodaySet | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  const date = getTodayIST();
  // Client-only: this card sits on a statically prerendered page, so rendering the date
  // during SSR would ship the build day in the HTML and mismatch on hydration.
  const hydrated = useIsHydrated();
  const today = hydrated ? formatISTDateLong(date) : "";

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // No date: the server decides what today is, and says which day it served.
      const set = await fetch("/api/daily-quiz")
        .then((r) => (r.ok ? r.json() : null))
        .then((t: DailyTest | null) => (t?.testId ? summarise(t) : null))
        .catch(() => null);
      const challengeDate = set?.testId ?? null;
      setTodaySet(set);

      if (!challengeDate) {
        setCardStatus("absent");
        return;
      }

      if (!user) {
        setCardStatus("login");
        return;
      }

      try {
        const r = await getDailyChallengeResult(user.uid, challengeDate);
        if (r) {
          setResult(r);
          setCardStatus("done");
        } else {
          setCardStatus("cta");
        }
      } catch (err) {
        console.error("[DailyChallengeCard] result check failed:", err);
        setCardStatus("cta");
      }
    });
    return () => unsubscribe();
  }, [date]);

  const handleSignIn = async () => {
    setLoginError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.dailyChallengeCard);
      // onAuthStateChanged will fire and update the card
    } catch (err) {
      setLoginError(signInErrorMessage(err));
    }
  };

  if (cardStatus === "pending") {
    return (
      <DailyDoseCardShell name="Today's set" date={today}>
        <DailyDoseCardSkeleton />
      </DailyDoseCardShell>
    );
  }

  if (cardStatus === "absent") {
    return (
      <DailyDoseCardShell name="Today's set" date={today}>
        {/* This used to read "Check back tomorrow!" and stop, which on the page whose whole
            premise is a daily habit is a dead end. A practice set keeps the habit going. */}
        <DailyDoseCardRow
          muted
          title="No challenge today"
          sub="A practice set keeps the habit going until tomorrow's challenge."
          action={
            <Link href="/cat-prep/practice" className="ed-btn" data-weight="secondary">
              Practise instead
            </Link>
          }
        />
      </DailyDoseCardShell>
    );
  }

  if (cardStatus === "login") {
    return (
      <DailyDoseCardShell name="Today's set" date={today}>
        {todaySet && <SetSummary set={todaySet} />}
        <DailyDoseCardRow
          title="Timed, then scored with every solution"
          sub={
            loginError ? (
              <span className="nk-dd-today__error">{loginError}</span>
            ) : (
              "Sign in to take it. Your score and streak are saved to your account"
            )
          }
          action={
            <button
              type="button"
              onClick={handleSignIn}
              className="ed-btn"
              data-weight="primary"
            >
              Sign in
            </button>
          }
        />
      </DailyDoseCardShell>
    );
  }

  if (cardStatus === "done" && result) {
    return (
      <DailyDoseCardShell
        name="Today's set"
        date={today}
        badge={
          <span className="ed-pill" data-state="correct">
            Done today
          </span>
        }
      >
        <div className="nk-dd-today__row">
          <div className="nk-dd-today__text">
            <p className="nk-dd-score">
              <span className="nk-dd-score__value">{result.score}</span>
              <span className="nk-dd-score__total"> / {result.totalMarks}</span>
            </p>
            <p className="nk-dd-today__sub">
              {result.sections.map((sec) => (
                <span key={sec.name} className="nk-dd-score__section">
                  <SectionMark name={sec.name} />
                  {/* A section scored 0 of 9 used to print in the correct-answer green,
                      because the test was score >= 0. */}
                  <strong data-state={signState(sec.score)}>
                    {sec.score > 0 ? `+${sec.score}` : sec.score}
                  </strong>
                </span>
              ))}
              <span className="nk-dd-score__time">{formatDuration(result.totalTimeSeconds)}</span>
            </p>
          </div>
          <Link
            href="/cat-prep/daily-dose/challenge"
            className="ed-btn"
            data-weight="secondary"
            onClick={() =>
              trackEvent("daily_challenge_card_clicked", {
                challenge_date: date,
                auth_state: "signed_in",
                button_id: "view_results",
              })
            }
          >
            See results
          </Link>
        </div>
      </DailyDoseCardShell>
    );
  }

  return (
    <DailyDoseCardShell name="Today's set" date={today}>
      {todaySet && <SetSummary set={todaySet} />}
      <DailyDoseCardRow
        title="Timed, then scored with every solution"
        sub="Answers save as you go. Finish it today to keep your streak"
        action={
          <Link
            href="/cat-prep/daily-dose/challenge"
            className="ed-btn"
            data-weight="primary"
            onClick={() =>
              trackEvent("daily_challenge_card_clicked", {
                challenge_date: date,
                auth_state: "signed_in",
                button_id: "take_challenge",
              })
            }
          >
            Take the challenge
          </Link>
        }
      />
    </DailyDoseCardShell>
  );
}
