// SignInGate — the screen shown before a timed test, for a visitor who is not signed in
"use client";

import Header from "./Header";
import SignInPanel from "./SignInPanel";
import Footer from "./Footer";
import type { DailyTest } from "../models/dailyChallenge";
import type { SignInLocation } from "@/constants/analyticsEvents";
import { hasFreeNavigation, testTimeLimitSeconds } from "../lib/sectionedTestTiming";

function minutes(seconds: number): string {
  const m = Math.round(seconds / 60);
  return `${m} min`;
}

/**
 * Both gates were a centred box on a bare page: a 48px emoji, one line, and a Google
 * button. No masthead, no footer, no way anywhere else — on two routes a visitor can land
 * on directly. And neither said what was behind the gate, although the test is already in
 * scope on both, carrying its section names, question counts and per-section durations.
 *
 * Asking for an account is a bigger request than the page was making the case for.
 */
export default function SignInGate({
  location,
  title,
  reason,
  test,
  error,
  signing,
  onSignIn,
  backHref,
  backLabel,
  markingNote,
}: {
  location: SignInLocation;
  title: string;
  reason: string;
  /** Null when there is nothing scheduled; the summary is simply omitted. */
  test: DailyTest | null;
  error?: string | null;
  signing: boolean;
  onSignIn: () => void;
  backHref: string;
  backLabel: string;
  /** How the test is marked, when that is not the current CAT's (an XAT mock). */
  markingNote?: string;
}) {
  const totalQuestions = test?.sections.reduce((n, s) => n + s.questions.length, 0) ?? 0;
  const totalSeconds = test ? testTimeLimitSeconds(test) : 0;
  const oneClock = test !== null && hasFreeNavigation(test);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />

      <SignInPanel
        location={location}
        title={title}
        reason={reason}
        error={error}
        signing={signing}
        onSignIn={onSignIn}
        backHref={backHref}
        backLabel={backLabel}
      >
        {test && test.sections.length > 0 && (
          <div className="gate__summary">
            <p className="gate__summary-head">
              {totalQuestions} questions &middot; {minutes(totalSeconds)} in total
            </p>
            <ul className="gate__sections">
              {test.sections.map((section) => (
                <li key={section.name}>
                  <span className="gate__section-name">{section.name}</span>
                  <span className="gate__section-meta">
                    {section.questions.length} questions
                    {!oneClock && <> &middot; {minutes(section.timeLimitSeconds)}</>}
                  </span>
                </li>
              ))}
            </ul>
            {test.sections.length > 1 && (
              <p className="gate__note">
                {oneClock
                  ? "One clock for all the sections: move between them freely, the way the real exam runs."
                  : "Sections are taken in order and timed separately, the way the real exam runs."}
              </p>
            )}
            {markingNote && <p className="gate__note">{markingNote}</p>}
          </div>
        )}
      </SignInPanel>

      <Footer />
    </div>
  );
}
