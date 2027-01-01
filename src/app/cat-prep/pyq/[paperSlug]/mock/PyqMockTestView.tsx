// PyqMockTestView — mock-test-taking shell; drives section/question/timer state via the shared sectioned-test hook, with section tabs when the paper runs on one clock (XAT)
"use client";

import { useEffect, useRef, useState } from "react";
import type {
  DailyChallengeDraft,
  DailyTest,
  DailyChallengeResult,
  SerializedDailyChallengeResult,
  VisitStatus,
} from "@/app/cat-prep/models/dailyChallenge";
import { useSectionedTest, type TestHook } from "@/app/cat-prep/lib/useSectionedTest";
import { nextPosition, type TestPosition } from "@/app/cat-prep/lib/sectionedTestTiming";
import { mockSchemeForSlug, unansweredPenaltyMarks } from "@/lib/mockScoring";
import { signedMarks } from "@/constants/xatRules";
import { savePyqMockDraft, clearPyqMockDraft, saveResultLocally } from "@/app/cat-prep/lib/pyqMockStore";
import { authedFetch } from "@/app/cat-prep/lib/authedFetch";
import { pyqPaperApiPath } from "@/constants/routes";
import { trackEvent } from "@/app/components/analytics";
import SectionHeader from "@/app/cat-prep/daily-dose/challenge/components/SectionHeader";
import QuestionPalette from "@/app/cat-prep/daily-dose/challenge/components/QuestionPalette";
import QuestionRenderer from "@/app/cat-prep/daily-dose/challenge/components/QuestionRenderer";
import ResultView from "@/app/cat-prep/daily-dose/challenge/components/ResultView";
import MockSectionTabs, { SECTION_TABS_HEIGHT } from "./MockSectionTabs";
import { pyqPaperHubPath } from "@/constants/pyqPapers";

type Props = {
  test: DailyTest;
  paperSlug: string;
  paperLabel: string;
  /** An XAT paper's marking, for its result screen. */
  markingNote?: string;
  uid: string;
  initialState?: DailyChallengeDraft;
  /**
   * The page opens the mock before Firebase has answered (P013), so the start is counted only
   * once this is true: signed in for sure and no result from another device.
   */
  trackStart: boolean;
  /**
   * Drafts are saved only once Firebase has confirmed `uid`, so a mock opened for a remembered
   * user who turns out to be someone else, or signed out, never writes over their draft.
   */
  canSave: boolean;
};

// "answered" takes ink on a sunk ground, not the correct tokens: nothing is graded while
// the test is still running, so a green cell would have told a user their wrong answers
// were right. PracticePalette already draws "answered" this way.
const PALETTE_STYLES: Record<VisitStatus | "current", { bg: string; color: string; border: string }> = {
  not_visited:       { bg: "var(--paper-sunk)", color: "var(--inert-text)", border: "var(--rule)" },
  visited:           { bg: "var(--caution-wash)", color: "var(--caution-text)", border: "var(--caution-text)" },
  answered:          { bg: "var(--paper-sunk)", color: "var(--ink)", border: "var(--ink)" },
  marked_for_review: { bg: "var(--review-wash)", color: "var(--review-text)", border: "var(--review-text)" },
  current:           { bg: "var(--ink)", color: "var(--paper)", border: "var(--ink)" },
};

export default function PyqMockTestView({ test, paperSlug, paperLabel, markingNote, uid, initialState, trackStart, canSave }: Props) {
  const [result, setResult] = useState<DailyChallengeResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const collectTimingRef = useRef<TestHook["collectTimingSnapshot"] | null>(null);
  const mobilePaletteRef = useRef<HTMLDivElement>(null);

  const {
    section,
    question,
    sectionIndex,
    questionIndex,
    sectionTimeLeft,
    questionTimeLeft,
    visitStatus,
    responses,
    isComplete,
    freeNavigation,
    goToQuestion,
    goToNextSection,
    openSection,
    setMCQAnswer,
    setTITAAnswer,
    toggleMarkForReview,
    submitChallenge,
    collectTimingSnapshot,
  } = useSectionedTest(test, initialState);

  collectTimingRef.current = collectTimingSnapshot;

  const sectionTimeLeftRef = useRef(sectionTimeLeft);
  sectionTimeLeftRef.current = sectionTimeLeft;
  const questionIndexRef = useRef(questionIndex);
  questionIndexRef.current = questionIndex;
  const visitStatusRef = useRef(visitStatus);
  visitStatusRef.current = visitStatus;
  const responsesRef = useRef(responses);
  responsesRef.current = responses;

  const totalQuestions = test.sections.reduce((sum, s) => sum + s.questions.length, 0);

  const startParams = useRef({ initialState, paperSlug, total_questions: totalQuestions });
  const startTracked = useRef(false);
  useEffect(() => {
    if (!trackStart || startTracked.current) return;
    startTracked.current = true;
    if (!startParams.current.initialState) {
      trackEvent("pyq_mock_started", {
        paper_slug: startParams.current.paperSlug,
        total_questions: startParams.current.total_questions,
      });
    }
  }, [trackStart]);

  // Keep the current question button centred in the mobile palette bar
  useEffect(() => {
    const container = mobilePaletteRef.current;
    if (!container) return;
    const btn = container.children[questionIndex] as HTMLElement | undefined;
    btn?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [questionIndex]);

  // Auto-save draft on every answer or section change (debounced 1s); skip when complete.
  // canSave is a dependency, so the first save follows Firebase's confirmation.
  useEffect(() => {
    if (isComplete || !canSave) return;
    const id = setTimeout(() => {
      savePyqMockDraft(uid, paperSlug, {
        testId: test.testId,
        sectionIndex,
        questionIndex: questionIndexRef.current,
        sectionTimeLeft: sectionTimeLeftRef.current,
        responses,
        visitStatus: visitStatusRef.current,
      });
    }, 1000);
    return () => clearTimeout(id);
  }, [responses, sectionIndex, isComplete, paperSlug, uid, test.testId, canSave]);

  // When the test ends: submit to API, save result to localStorage
  useEffect(() => {
    if (!isComplete || !collectTimingRef.current) return;

    async function finalise() {
      setSaving(true);
      setSaveError(false);
      try {
        const { timings, totalTimeSeconds } = collectTimingRef.current!();
        const res = await authedFetch(pyqPaperApiPath(paperSlug, "submit"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responses: responsesRef.current, timings, totalTimeSeconds }),
        });

        if (res.status === 409) {
          const stored = await authedFetch(pyqPaperApiPath(paperSlug, "result"));
          if (stored.ok) {
            const data = (await stored.json()) as SerializedDailyChallengeResult;
            const computed: DailyChallengeResult = { ...data, completedAt: new Date(data.completedAt) };
            saveResultLocally(uid, paperSlug, computed);
            setResult(computed);
          }
          return;
        }

        if (!res.ok) throw new Error(`Submit failed: ${res.status}`);

        const data = (await res.json()) as SerializedDailyChallengeResult;
        const computed: DailyChallengeResult = { ...data, completedAt: new Date(data.completedAt) };
        saveResultLocally(uid, paperSlug, computed);
        clearPyqMockDraft(uid, paperSlug);
        setResult(computed);
        const correct = computed.sections.reduce((n, s) => n + Object.values(s.responses).filter((r) => r.correct).length, 0);
        trackEvent("pyq_mock_submitted", {
          paper_slug: paperSlug,
          total_questions: totalQuestions,
          correct_count: correct,
          score_percent: Math.round((correct / totalQuestions) * 100),
          time_taken_seconds: data.totalTimeSeconds ?? 0,
        });
      } catch (err) {
        console.error("[PyqMockTestView] finalise failed:", err);
        setSaveError(true);
      } finally {
        setSaving(false);
      }
    }

    finalise();
  }, [isComplete, paperSlug, uid, totalQuestions]);

  // --- Completed state ---
  if (isComplete) {
    if (saving || !result) {
      return (
        <div
          className="min-h-screen flex items-center justify-center"
          style={{ background: "var(--paper)" }}
        >
          <p className="text-ink-faint text-sm">Evaluating your answers…</p>
        </div>
      );
    }

    return (
      <ResultView
        result={result}
        test={test}
        saveError={saveError}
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

  if (!section || !question) return null;

  const hasPrev = questionIndex > 0;
  const isLastSection = sectionIndex === test.sections.length - 1;

  // Within the section, or on to the next section's first question under one clock
  const next = nextPosition(test, { sectionIndex, questionIndex });
  const moveTo = (pos: TestPosition) =>
    pos.sectionIndex === sectionIndex ? goToQuestion(pos.questionIndex) : openSection(pos.sectionIndex, pos.questionIndex);

  // Right nav button state
  let rightBtnLabel = "Save & Next →";
  let rightBtnAction = () => {
    if (next) moveTo(next);
  };
  let rightBtnDisabled = false;
  if (!next) {
    if (isLastSection) {
      rightBtnLabel = "Save & Submit";
      rightBtnAction = () => setShowConfirmModal(true);
    } else {
      rightBtnDisabled = true;
    }
  }

  // Stats for submit confirm modal: the whole paper under one clock, else the section being submitted
  const allQuestions = test.sections.flatMap((s) => s.questions);
  const countedQuestions = freeNavigation ? allQuestions : section.questions;
  const answeredCount = countedQuestions.filter(
    (q) => responses[q.questionId] != null
  ).length;
  const markedCount = countedQuestions.filter(
    (q) => visitStatus[q.questionId] === "marked_for_review"
  ).length;
  const unansweredCount = countedQuestions.length - answeredCount;
  // XAT charges for unanswered questions across the whole paper, beyond a free allowance.
  const scheme = mockSchemeForSlug(paperSlug);
  const paperUnanswered = allQuestions.filter((q) => responses[q.questionId] == null).length;
  const skipPenalty = unansweredPenaltyMarks(paperUnanswered, scheme);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <SectionHeader
        sectionName={section.name}
        sectionTimeLeft={sectionTimeLeft}
        questionTimeLeft={questionTimeLeft}
        onSubmitChallenge={() => setShowConfirmModal(true)}
        backHref={pyqPaperHubPath(paperSlug)}
      />

      {freeNavigation && (
        <MockSectionTabs
          sections={test.sections}
          currentIndex={sectionIndex}
          responses={responses}
          onSelect={(idx) => openSection(idx)}
        />
      )}

      {/*
        On mobile the fixed palette bar is ~60px tall. Add matching bottom padding
        so the last content element is never hidden behind it.
        env(safe-area-inset-bottom) handles iOS home-indicator overlap.
      */}
      <div
        style={{
          maxWidth: 960,
          margin: "0 auto",
          width: "100%",
          padding: "24px 16px",
          paddingBottom: "calc(24px + 60px + env(safe-area-inset-bottom, 0px))",
          flex: 1,
        }}
        className="md:[padding-bottom:24px]"
      >
        <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
          {/* Question area */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <QuestionRenderer
              question={question}
              questionNumber={questionIndex + 1}
              response={responses[question.questionId] ?? null}
              onMCQSelect={(idx) => setMCQAnswer(question.questionId, idx)}
              onTITAChange={(val) => setTITAAnswer(question.questionId, val)}
            />

            {/* Navigation row */}
            <div className="flex items-center justify-between mt-5">
              <button
                onClick={() => goToQuestion(questionIndex - 1)}
                disabled={!hasPrev}
                className="font-semibold disabled:opacity-40"
                style={{
                  padding: "9px 20px",
                  background: "var(--paper-sunk)",
                  color: "var(--ink)",
                  border: "1px solid var(--rule-firm)",
                  fontSize: 13,
                  cursor: hasPrev ? "pointer" : "not-allowed",
                  fontFamily: "inherit",
                }}
              >
                ← Prev
              </button>

              <div className="flex items-center gap-2">
                <span style={{ fontSize: 12, color: "var(--ink-faint)", fontVariantNumeric: "tabular-nums" }}>
                  {questionIndex + 1} / {section.questions.length}
                </span>
                <button
                  onClick={() => toggleMarkForReview(question.questionId)}
                  style={{
                    padding: "7px 14px",
                    background:
                      visitStatus[question.questionId] === "marked_for_review"
                        ? "var(--review-wash)"
                        : "var(--paper-sunk)",
                    color:
                      visitStatus[question.questionId] === "marked_for_review"
                        ? "var(--review-text)"
                        : "var(--ink-faint)",
                    border: `1.5px solid ${
                      visitStatus[question.questionId] === "marked_for_review"
                        ? "var(--review-text)"
                        : "var(--rule-firm)"
                    }`,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                  }}
                >
                  {visitStatus[question.questionId] === "marked_for_review"
                    ? "★ Review"
                    : "☆ Review"}
                </button>
              </div>

              <button
                onClick={rightBtnAction}
                disabled={rightBtnDisabled}
                className="font-semibold disabled:opacity-40"
                style={{
                  padding: "9px 20px",
                  background: rightBtnDisabled ? "var(--paper-sunk)" : "var(--ink)",
                  color: rightBtnDisabled ? "var(--ink-faint)" : "var(--paper)",
                  border: "1px solid var(--rule-firm)",
                  fontSize: 13,
                  cursor: rightBtnDisabled ? "not-allowed" : "pointer",
                  fontFamily: "inherit",
                }}
              >
                {rightBtnLabel}
              </button>
            </div>

            {/* Next Section button — shown when a next section exists; one clock has the tabs instead */}
            {!freeNavigation && sectionIndex < test.sections.length - 1 && (
              <div
                style={{
                  marginTop: 18,
                  padding: "14px 16px",
                  border: "1.5px solid var(--rule-firm)",
                  background: "var(--paper-sunk)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span className="text-ink-faint" style={{ fontSize: 13 }}>
                  Done with this section? Move to the next — you cannot come back.
                </span>
                <button
                  onClick={goToNextSection}
                  className="font-medium"
                  style={{
                    padding: "8px 18px",
                    background: "var(--ink)",
                    color: "var(--paper)",
                    border: "none",
                    fontSize: 13,
                    cursor: "pointer",
                    fontFamily: "inherit",
                    whiteSpace: "nowrap",
                    marginLeft: 16,
                    flexShrink: 0,
                  }}
                >
                  Next Section →
                </button>
              </div>
            )}
          </div>

          {/* Palette sidebar — desktop only */}
          <div
            className="hidden md:block"
            style={{
              width: 196,
              flexShrink: 0,
              background: "var(--paper)",
              border: "1.5px solid var(--rule-firm)",
              padding: "16px 14px",
              position: "sticky",
              top: freeNavigation ? 72 + SECTION_TABS_HEIGHT : 72,
            }}
          >
            <QuestionPalette
              sectionName={section.name}
              questions={section.questions}
              visitStatus={visitStatus}
              currentIndex={questionIndex}
              onSelect={goToQuestion}
            />
          </div>
        </div>
      </div>

      {/* Mobile-only fixed question palette bar */}
      <div
        className="md:hidden"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          background: "var(--paper)",
          borderTop: "1.5px solid var(--rule-firm)",
          boxShadow: "0 -4px 20px rgba(30,58,95,0.08)",
          zIndex: 50,
          padding: "10px 16px",
          paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div
          ref={mobilePaletteRef}
          style={{
            display: "flex",
            gap: 7,
            overflowX: "auto",
            scrollbarWidth: "none",
          }}
        >
          {section.questions.map((q, idx) => {
            const isCurrent = idx === questionIndex;
            const styleKey = isCurrent ? "current" : (visitStatus[q.questionId] ?? "not_visited");
            const s = PALETTE_STYLES[styleKey];
            return (
              <button
                key={q.questionId}
                onClick={() => goToQuestion(idx)}
                style={{
                  width: 36,
                  height: 36,
                  background: s.bg,
                  color: s.color,
                  border: `1.5px solid ${s.border}`,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirm submit modal */}
      {showConfirmModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--scrim)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            style={{
              background: "var(--paper)",
              padding: "28px 24px 24px",
              maxWidth: 360,
              width: "100%",
              boxShadow: "0 24px 64px rgba(15,23,42,0.22)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-semibold text-ink" style={{ fontSize: 18, marginBottom: 16 }}>
              Submit Mock Test?
            </p>

            {/* Attempt summary */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 8,
                marginBottom: 20,
              }}
            >
              {[
                { label: "Answered", value: answeredCount, color: "var(--ink)", bg: "var(--paper-sunk)", border: "var(--ink)" },
                { label: "Unanswered", value: unansweredCount, color: "var(--caution-text)", bg: "var(--caution-wash)", border: "var(--caution-text)" },
                { label: "For Review", value: markedCount, color: "var(--review-text)", bg: "var(--review-wash)", border: "var(--review-text)" },
              ].map(({ label, value, color, bg, border }) => (
                <div
                  key={label}
                  style={{
                    textAlign: "center",
                    padding: "10px 8px",
                    background: bg,
                    border: `1.5px solid ${border}`,
                  }}
                >
                  <p className="font-semibold" style={{ fontSize: 20, color, lineHeight: 1 }}>
                    {value}
                  </p>
                  <p style={{ fontSize: 12, color, marginTop: 4, fontWeight: 600, opacity: 0.8 }}>
                    {label}
                  </p>
                </div>
              ))}
            </div>

            {scheme.unansweredPenalty !== 0 && (
              <p style={{ fontSize: 12, color: "var(--caution-text)", marginBottom: 12, lineHeight: 1.5 }}>
                Each unanswered question beyond the first {scheme.freeUnanswered} costs{" "}
                {signedMarks(scheme.unansweredPenalty)}
                {skipPenalty < 0 ? `: ${signedMarks(skipPenalty)} as it stands.` : "."}
              </p>
            )}

            <p style={{ fontSize: 12, color: "var(--ink-faint)", marginBottom: 20, lineHeight: 1.5 }}>
              Once submitted, you cannot change your answers. This is a one-time attempt.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="font-semibold"
                style={{
                  flex: 1,
                  padding: "11px 0",
                  background: "var(--paper-sunk)",
                  color: "var(--ink)",
                  border: "1px solid var(--rule-firm)",
                  fontSize: 14,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => { setShowConfirmModal(false); submitChallenge(); }}
                className="font-medium"
                style={{
                  flex: 1,
                  padding: "11px 0",
                  background: "var(--ink)",
                  color: "var(--paper)",
                  border: "none",
                  fontSize: 14,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Submit →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
