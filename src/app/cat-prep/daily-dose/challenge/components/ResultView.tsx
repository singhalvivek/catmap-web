// ResultView — post-test result screen: overall score, time, the source papers or marking, and a row per section
"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { DailyChallengeResult, DailyTest } from "../../../models/dailyChallenge";
import SectionSummaryRow from "./SectionSummaryRow";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { trackEvent } from "@/app/components/analytics";
import { formatDuration } from "@/lib/dateIST";
import { DAILY_MARKS } from "@/constants/dailyChallenge";
import { PROFILE_PATH } from "@/constants/routes";
import { unansweredPenaltyNote } from "@/lib/mockScoring";

type Props = {
  result: DailyChallengeResult;
  test: DailyTest;
  saveError: boolean;
  is_returning?: boolean;
  title?: string;
  backHref?: string;
  backLabel?: string;
  analyticsEvent?: string;
  reviewHref?: string;
  analysisHref?: string;
  /** How the paper was marked, when it is not the current CAT's (an XAT mock). */
  markingNote?: string;
};

export default function ResultView({
  result,
  test,
  saveError,
  is_returning = false,
  title = "Today's daily challenge",
  backHref = "/cat-prep",
  backLabel = "Back to the syllabus",
  analyticsEvent = "daily_challenge_result_viewed",
  reviewHref,
  analysisHref,
  markingNote,
}: Props) {
  const pct = result.totalMarks > 0
    ? Math.round((result.score / result.totalMarks) * 100)
    : 0;

  const eventParams = useRef({
    challenge_date: result.completedAt.toISOString().slice(0, 10),
    test_id: result.testId,
    score_percent: pct,
    is_returning,
  });
  useEffect(() => {
    trackEvent(analyticsEvent, eventParams.current);
  }, [analyticsEvent]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <header className="nk-head">
        <div className="nk-head__inner">
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">Your result</p>
        </div>
      </header>

      <main className="nk-result">
        <p className="nk-result__score">
          <span className="nk-result__net">{result.score}</span>
          <span className="nk-result__total"> / {result.totalMarks}</span>
        </p>
        <p className="nk-result__meta">
          {pct}% of the marks, {formatDuration(result.totalTimeSeconds)} in all
        </p>
        {test.source && (
          <p className="nk-result__note">
            From {test.source}, scored the current CAT way: +{DAILY_MARKS.correct} / {DAILY_MARKS.wrongMcq}, TITA +{DAILY_MARKS.correct} / {DAILY_MARKS.wrongTita}
          </p>
        )}
        {markingNote && <p className="nk-result__note">{markingNote}</p>}
        {result.unansweredPenalty && (
          <p className="nk-result__note">{unansweredPenaltyNote(result.unansweredPenalty)}</p>
        )}

        {saveError && (
          <p className="ed-notice" data-state="wrong" role="alert">
            Could not save your result. Please note your score.
          </p>
        )}

        <h2 className="nk-result__h2">By section</h2>
        <ol className="nk-result__sections">
          {result.sections.map((secResult, i) => {
            const testSection = test.sections[i];
            if (!testSection) return null;
            return (
              <SectionSummaryRow
                key={secResult.name}
                testSection={testSection}
                sectionResult={secResult}
              />
            );
          })}
        </ol>

        {(analysisHref || reviewHref) && (
          <div className="nk-result__actions">
            {analysisHref && (
              <Link href={analysisHref} className="ed-btn nk-btn-lg" data-weight="primary">
                See the full analysis
              </Link>
            )}
            {reviewHref && (
              <Link
                href={reviewHref}
                className="ed-btn nk-btn-lg"
                data-weight={analysisHref ? "secondary" : "primary"}
              >
                Review your answers
              </Link>
            )}
          </div>
        )}

        <p className="nk-result__links">
          <Link href={PROFILE_PATH}>See it on your profile</Link>
          <Link href={backHref}>{backLabel}</Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}
