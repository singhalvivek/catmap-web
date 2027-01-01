// useSectionedTest — manages timers, navigation, and answer state for any multi-section timed test: a clock per section in order, or one clock with free section switching
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DailyChallengeDraft,
  DailyTest,
  VisitStatus,
} from "../models/dailyChallenge";
import { canOpenSection, clockExpiry, hasFreeNavigation, initialClockSeconds } from "./sectionedTestTiming";

export type TestHook = ReturnType<typeof useSectionedTest>;

/**
 * `sectionTimeLeft` is the running clock: the current section's, or the whole test's when the
 * test sets `totalTimeLimitSeconds` (`freeNavigation`), in which case `openSection` can move to
 * any section without touching it.
 */
export function useSectionedTest(test: DailyTest, draft?: DailyChallengeDraft) {
  const freeNavigation = hasFreeNavigation(test);
  // Clamp draft indices so stale drafts don't crash if the test structure changed
  const initSectionIndex = Math.min(
    draft?.sectionIndex ?? 0,
    Math.max(0, test.sections.length - 1)
  );
  const initSection = test.sections[initSectionIndex];
  const initQuestionIndex = Math.min(
    draft?.questionIndex ?? 0,
    Math.max(0, (initSection?.questions.length ?? 1) - 1)
  );

  const [sectionIndex, setSectionIndex] = useState(initSectionIndex);
  const [questionIndex, setQuestionIndex] = useState(initQuestionIndex);
  const [sectionTimeLeft, setSectionTimeLeft] = useState(() => initialClockSeconds(test, draft));
  // Per-question timer is not persisted — starts fresh on resume
  const [questionTimeLeft, setQuestionTimeLeft] = useState<number | null>(
    () => initSection?.questions[initQuestionIndex]?.timeLimitSeconds ?? null
  );
  const [visitStatus, setVisitStatus] = useState<Record<string, VisitStatus>>(
    draft?.visitStatus ?? {}
  );
  const [responses, setResponses] = useState<Record<string, number | null>>(
    draft?.responses ?? {}
  );
  const [isComplete, setIsComplete] = useState(false);

  const section = test.sections[sectionIndex];
  const question = section?.questions[questionIndex] ?? null;

  // Stable derived values used as effect deps to avoid optional-chaining in dep arrays
  const questionId = question?.questionId;
  const questionTimeLimit = question?.timeLimitSeconds ?? null;

  const responsesRef = useRef<Record<string, number | null>>({});
  // Keep ref in sync after each render so callbacks always see the latest responses
  useEffect(() => { responsesRef.current = responses; });

  const testStartTimeRef = useRef(0);
  const questionEnterTimeRef = useRef(0);
  const activeQuestionIdRef = useRef<string | undefined>(undefined);
  const timeSpentRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const now = Date.now();
    testStartTimeRef.current = now;
    questionEnterTimeRef.current = now;
  }, []);

  // Reset question timer and mark as visited when the active question changes
  const [prevQId, setPrevQId] = useState(questionId);
  if (prevQId !== questionId) {
    setPrevQId(questionId);
    setQuestionTimeLeft(questionTimeLimit);
    if (questionId) {
      setVisitStatus((prev) => {
        if (prev[questionId] === "answered" || prev[questionId] === "marked_for_review")
          return prev;
        return { ...prev, [questionId]: "visited" };
      });
    }
  }

  // When the clock reaches zero: submit, or move to the next section on its own clock
  const [prevSectionTimeLeft, setPrevSectionTimeLeft] = useState(sectionTimeLeft);
  if (prevSectionTimeLeft !== sectionTimeLeft) {
    setPrevSectionTimeLeft(sectionTimeLeft);
    if (!isComplete && sectionTimeLeft === 0) {
      const expiry = clockExpiry(test, sectionIndex);
      if (expiry.kind === "submit") {
        setIsComplete(true);
      } else {
        const nextSection = test.sections[expiry.sectionIndex];
        setSectionIndex(expiry.sectionIndex);
        setQuestionIndex(0);
        setSectionTimeLeft(expiry.clockSeconds);
        setQuestionTimeLeft(nextSection.questions[0]?.timeLimitSeconds ?? null);
      }
    }
  }

  // Auto-advance question when its per-question timer reaches zero
  const [prevQTimeLeft, setPrevQTimeLeft] = useState(questionTimeLeft);
  if (prevQTimeLeft !== questionTimeLeft) {
    setPrevQTimeLeft(questionTimeLeft);
    if (questionTimeLeft === 0 && !isComplete) {
      const next = questionIndex + 1;
      if (next < (section?.questions.length ?? 0)) {
        setQuestionIndex(next);
      }
    }
  }

  // Update timing refs when question changes — ref mutations only, no setState
  useEffect(() => {
    const prev = activeQuestionIdRef.current;
    if (prev) {
      const elapsed = Math.round((Date.now() - questionEnterTimeRef.current) / 1000);
      timeSpentRef.current[prev] = (timeSpentRef.current[prev] ?? 0) + elapsed;
    }
    activeQuestionIdRef.current = questionId;
    questionEnterTimeRef.current = Date.now();
  }, [questionId]);

  // Countdown — restarts with each section's clock; one clock for the whole test runs straight on
  const clockKey = freeNavigation ? -1 : sectionIndex;
  useEffect(() => {
    if (isComplete) return;
    const id = setInterval(() => {
      setSectionTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [clockKey, isComplete]);

  // Per-question override timer — initial reset is handled above; only manages the interval
  useEffect(() => {
    if (questionTimeLimit === null || isComplete) return;
    const id = setInterval(() => {
      setQuestionTimeLeft((t) => (t !== null ? Math.max(0, t - 1) : null));
    }, 1000);
    return () => clearInterval(id);
  }, [questionId, questionTimeLimit, isComplete]);

  const goToQuestion = useCallback(
    (idx: number) => {
      if (!section || idx < 0 || idx >= section.questions.length) return;
      setQuestionIndex(idx);
    },
    [section]
  );

  const setMCQAnswer = useCallback((questionId: string, optionIndex: number) => {
    setResponses((prev) => ({ ...prev, [questionId]: optionIndex }));
    setVisitStatus((prev) => ({ ...prev, [questionId]: "answered" }));
  }, []);

  const setTITAAnswer = useCallback((questionId: string, value: number | null) => {
    setResponses((prev) => ({ ...prev, [questionId]: value }));
    setVisitStatus((prev) => ({
      ...prev,
      [questionId]: value !== null ? "answered" : "visited",
    }));
  }, []);

  const toggleMarkForReview = useCallback((questionId: string) => {
    setVisitStatus((prev) => {
      if (prev[questionId] === "marked_for_review") {
        const hasAnswer =
          responsesRef.current[questionId] !== null &&
          responsesRef.current[questionId] !== undefined;
        return { ...prev, [questionId]: hasAnswer ? "answered" : "visited" };
      }
      return { ...prev, [questionId]: "marked_for_review" };
    });
  }, []);

  const submitChallenge = useCallback(() => {
    setIsComplete(true);
  }, []);

  // Under a clock per section, only the next section opens (starting its clock): sections are
  // forward-only once started. Under one clock, any section opens and the clock runs on.
  const openSection = useCallback(
    (next: number, nextQuestion = 0) => {
      if (!canOpenSection(test, sectionIndex, next)) return;
      const nextSection = test.sections[next];
      setSectionIndex(next);
      setQuestionIndex(nextQuestion);
      if (!freeNavigation) setSectionTimeLeft(nextSection.timeLimitSeconds);
      setQuestionTimeLeft(nextSection.questions[nextQuestion]?.timeLimitSeconds ?? null);
    },
    [test, sectionIndex, freeNavigation]
  );

  const goToNextSection = useCallback(() => openSection(sectionIndex + 1), [openSection, sectionIndex]);

  /**
   * Snapshot current timing data for submission.
   * Flushes time for the active question before returning — call only once on submit.
   */
  const collectTimingSnapshot = useCallback((): {
    timings: Record<string, number>;
    totalTimeSeconds: number;
  } => {
    const activeId = activeQuestionIdRef.current;
    if (activeId) {
      const elapsed = Math.round((Date.now() - questionEnterTimeRef.current) / 1000);
      timeSpentRef.current[activeId] = (timeSpentRef.current[activeId] ?? 0) + elapsed;
      questionEnterTimeRef.current = Date.now(); // prevent double-counting if called again
    }
    return {
      timings: { ...timeSpentRef.current },
      totalTimeSeconds: Math.round((Date.now() - testStartTimeRef.current) / 1000),
    };
  }, []);

  return {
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
  };
}
