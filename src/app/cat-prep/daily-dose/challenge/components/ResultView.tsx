// ResultView — post-test result screen: overall score, time, the source papers, and per-section expandable breakdown
"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { DailyChallengeResult, DailyTest } from "../../../models/dailyChallenge";
import SectionSummaryRow from "./SectionSummaryRow";
import { trackEvent } from "@/app/components/analytics";
import { formatDuration } from "@/lib/dateIST";
import { DAILY_MARKS } from "@/constants/dailyChallenge";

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
};

export default function ResultView({
  result,
  test,
  saveError,
  is_returning = false,
  title = "Daily Challenge · Results",
  backHref = "/cat-prep",
  backLabel = "← Back to Roadmap",
  analyticsEvent = "daily_challenge_result_viewed",
  reviewHref,
  analysisHref,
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
    <div className="min-h-screen" style={{ background: "var(--paper)" }}>
      {/* Sticky top bar */}
      <div
        style={{
          background: "var(--invert-bg)",
          height: 52,
          display: "flex",
          alignItems: "center",
          padding: "0 24px",
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <span className="font-extrabold" style={{ fontSize: 15, color: "var(--invert-ink)" }}>
          {title}
        </span>
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "32px 16px 48px" }}>
        {/* Score hero */}
        <div
          style={{
            background: "var(--paper)",
            border: "1.5px solid var(--rule)",
            padding: "28px 24px",
            textAlign: "center",
            marginBottom: 20,
          }}
        >
          <p className="ed-muted" style={{ fontSize: 12, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: 8 }}>
            Total Score
          </p>
          <p
            className="font-extrabold"
            style={{ fontSize: 44, lineHeight: 1, marginBottom: 4, color: "var(--ink)" }}
          >
            {result.score}
            <span className="font-medium ed-muted" style={{ fontSize: 24 }}>
              {" "}/ {result.totalMarks}
            </span>
          </p>
          <p className="ed-muted" style={{ fontSize: 13, marginBottom: 16 }}>
            {pct}% · {formatDuration(result.totalTimeSeconds)} total time
          </p>
          {test.source && (
            <p className="ed-muted" style={{ fontSize: 12, marginTop: -8, marginBottom: 16 }}>
              From {test.source}, scored the current CAT way: +{DAILY_MARKS.correct} / {DAILY_MARKS.wrongMcq}, TITA +{DAILY_MARKS.correct} / {DAILY_MARKS.wrongTita}
            </p>
          )}

          {/* Quick stat pills */}
          <div className="flex justify-center gap-3" style={{ flexWrap: "wrap" }}>
            {result.sections.map((sec) => (
              <div
                key={sec.name}
                style={{
                  padding: "5px 14px",
                  borderRadius: 100,
                  background: "var(--paper-sunk)",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--ink)",
                }}
              >
                {sec.name}: {sec.score > 0 ? `+${sec.score}` : sec.score}
              </div>
            ))}
          </div>
        </div>

        {saveError && (
          <p className="text-xs mb-4 text-center" style={{ color: "var(--wrong-text)" }}>
            Could not save your result. Please note your score.
          </p>
        )}

        {/* Per-section breakdown */}
        <p
          className="font-extrabold"
          style={{ fontSize: 13, letterSpacing: "0.4px", textTransform: "uppercase", marginBottom: 10, color: "var(--ink)" }}
        >
          Section Breakdown
        </p>

        <div className="flex flex-col gap-3" style={{ marginBottom: 20 }}>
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
        </div>

        {analysisHref && (
          <div style={{ textAlign: "center", marginBottom: 12 }}>
            <Link
              href={analysisHref}
              className="font-bold w-full"
              style={{
                display: "block",
                padding: "13px 32px",
                background: "var(--accent)",
                color: "var(--paper)",
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              See full analysis →
            </Link>
          </div>
        )}

        {reviewHref && (
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <Link
              href={reviewHref}
              className="font-bold w-full"
              style={{
                display: "block",
                padding: "13px 32px",
                background: "var(--ink)",
                color: "var(--paper)",
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              Review Answers →
            </Link>
          </div>
        )}

        <div
          style={{
            textAlign: "center",
            marginBottom: 20,
            padding: "12px 16px",
            background: "var(--paper-sunk)",
            border: "1px solid var(--rule)",
            borderRadius: 12,
          }}
        >
          <Link
            href="/cat-prep/profile"
            className="font-bold"
            style={{ color: "var(--accent-text)", fontSize: 13.5, textDecoration: "none" }}
          >
            See this in your progress — open your profile →
          </Link>
        </div>

        <div style={{ textAlign: "center" }}>
          <Link
            href={backHref}
            className="font-bold"
            style={{
              display: "inline-block",
              padding: "12px 32px",
              background: reviewHref ? "var(--paper-sunk)" : "var(--ink)",
              color: reviewHref ? "var(--ink)" : "var(--paper)",
              fontSize: 14,
              textDecoration: "none",
            }}
          >
            {backLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
