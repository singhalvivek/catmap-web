// QuestionPlayer — the practice player for MCQs and para-jumble sequences: question, check, explanation, palette
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PracticeQuestion, PracticeQuestionSolution, OptionsMap } from "@/app/cat-prep/models/practice";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import { PracticePalette, type PillState } from "@/app/cat-prep/components/practice/PracticePalette";
import DifficultyBadge from "@/app/cat-prep/components/practice/DifficultyBadge";
import KeepAnswersStrip from "@/app/cat-prep/components/practice/KeepAnswersStrip";
import { answerState } from "@/app/cat-prep/components/practice/answerState";
import { NO_ANSWER_SENTINEL } from "@/app/cat-prep/lib/practiceProgressStore";
import type { PracticeFeature } from "@/constants/analyticsEvents";

type OptionKey = keyof OptionsMap;
const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

// Para Jumbles give four sentences and ask for their order, so the answer is a sequence
// like "2413" rather than an option. Stored in correct_text; correct_answer is null.
const JUMBLE_SEQUENCE = /^[1-4]{4}$/;

function isCompleteSequence(value: string): boolean {
  return JUMBLE_SEQUENCE.test(value) && new Set(value).size === 4;
}

function MathContent({ html, containerRef }: { html: string; containerRef: React.RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    type MathJaxInstance = {
      typesetPromise?: (els: HTMLElement[]) => Promise<void>;
      startup?: { promise?: Promise<void> };
    };
    const mjax = (window as Window & { MathJax?: MathJaxInstance }).MathJax;
    if (!mjax) return;
    const run = () => {
      if (typeof mjax.typesetPromise === "function" && el) {
        mjax.typesetPromise([el]).catch(() => {});
      }
    };
    if (mjax.startup?.promise) {
      mjax.startup.promise.then(run).catch(() => {});
    } else {
      run();
    }
  }, [html, containerRef]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function QuestionPlayer({
  questions,
  storageKey,
  feature,
}: {
  questions: PracticeQuestion[];
  storageKey: string;
  feature: PracticeFeature;
}) {
  // `?q=` is read from the URL after mount rather than through useSearchParams, which is
  // a dynamic API: using it during render opted this whole subtree out of prerendering,
  // so every practice chapter page served Googlebot a breadcrumb, a heading and no
  // questions at all. Starting at question 1 makes the first render deterministic, so the
  // page prerenders; a deep link still lands on its question immediately after hydration.
  const [currentNum, setCurrentNum] = useState(1);

  useEffect(() => {
    const q = parseInt(new URLSearchParams(window.location.search).get("q") ?? "1", 10);
    if (!isNaN(q) && q >= 1 && q <= questions.length) setCurrentNum(q);
  }, [questions.length]);

  const { answers, correctAnswers, setAnswer, setCorrectAnswer } = usePracticeProgress(storageKey, feature);
  const [sessionSolutions, setSessionSolutions] = useState<Record<number, PracticeQuestionSolution>>({});
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const question = questions.find((q) => q.question_number === currentNum) ?? questions[0];
  const isJumble = question?.question_type === "jumble";
  // For an MCQ this is the chosen letter; for a jumble it is the typed sequence.
  const given = question ? (answers[question.question_number] ?? null) : null;
  const selected = isJumble ? null : (given as OptionKey | null);
  const sessionSolution = question ? (sessionSolutions[question.question_number] ?? null) : null;
  const isChecked = question ? !!correctAnswers[question.question_number] : false;
  const recordedAnswer = question ? correctAnswers[question.question_number] : undefined;
  const correctLetter = isJumble ? undefined : (recordedAnswer as OptionKey | undefined);
  const answerUnavailable = recordedAnswer === NO_ANSWER_SENTINEL;
  const canCheck = isJumble ? isCompleteSequence(given ?? "") : !!selected;

  // History is updated directly rather than through the router: this only records which
  // question is showing, and a router push would re-render the route for a value the
  // component already holds. pushState, not replaceState — Back must return to the
  // previous question, as it did before, rather than leaving the chapter entirely.
  const navigateTo = useCallback((num: number) => {
    setCurrentNum(num);
    const params = new URLSearchParams(window.location.search);
    params.set("q", String(num));
    window.history.pushState(null, "", `?${params.toString()}`);
  }, []);

  // pushState alone does not fire popstate handling, so Back would change the URL without
  // moving the player. This keeps the two in step.
  useEffect(() => {
    const onPop = () => {
      const q = parseInt(new URLSearchParams(window.location.search).get("q") ?? "1", 10);
      setCurrentNum(!isNaN(q) && q >= 1 && q <= questions.length ? q : 1);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [questions.length]);

  async function checkSolution() {
    if (!question || !canCheck) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/practice/questions/${question._id}/solution`);
      if (res.ok) {
        const data = (await res.json()) as PracticeQuestionSolution;
        setSessionSolutions((prev) => ({ ...prev, [question.question_number]: data }));
        // A jumble's answer lives in correct_text; the sentinel keeps a question with no
        // key at all from leaving the user on a button that does nothing.
        // `||`, not `??`: PracticeQuestionSolution types correct_answer as a plain string
        // while the collection stores null for keyless rows, so an empty string is just as
        // plausible a shape — and an empty key would leave isChecked false forever, with a
        // live Check button and no verdict.
        setCorrectAnswer(
          question.question_number,
          data.correct_answer || data.correct_text || NO_ANSWER_SENTINEL
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function getPillState(qNum: number): PillState {
    if (qNum === currentNum) return "current";
    return answerState(answers[qNum], correctAnswers[qNum]);
  }

  if (!question) return null;

  const optionState = (key: OptionKey): OptionState => {
    // With no key to grade against, the choice stays merely selected — marking it wrong
    // would be asserting something we don't know.
    if (correctLetter && !answerUnavailable) {
      if (key === correctLetter) return "correct";
      if (key === selected) return "wrong";
      return "idle";
    }
    return selected === key ? "selected" : "idle";
  };

  const verdict = !isChecked
    ? null
    : answerUnavailable
      ? { state: "caution", text: "The answer key is missing for this question." }
      : isJumble
        ? given === recordedAnswer
          ? { state: "correct", text: "Correct" }
          : { state: "wrong", text: `Incorrect. The correct order is ${recordedAnswer}` }
        : null;

  return (
    <div className="np-shell np-player">
      <div ref={containerRef} className="np-player__main">
        <p className="np-qhead">
          <span className="np-qhead__num">
            Question {question.question_number} of {questions.length}
          </span>
          <DifficultyBadge level={question.difficulty} />
        </p>

        <div className="np-qtext">
          <MathContent html={question.question} containerRef={containerRef} />
        </div>

        {/* Answer area — options for an MCQ, ordered sentences plus a sequence for a jumble */}
        {isJumble ? (
          <div>
            <ol className="np-jumble">
              {OPTION_KEYS.map((key, i) => (
                <li key={key} className="np-jumble__item">
                  <span className="np-jumble__num">{i + 1}</span>
                  <span>
                    <MathContent html={question.options[key]} containerRef={containerRef} />
                  </span>
                </li>
              ))}
            </ol>

            <label htmlFor="jumble-sequence" className="np-jumble__label">
              Your order, for example 2413
            </label>
            <input
              id="jumble-sequence"
              className="ed-field np-jumble__input"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={given ?? ""}
              disabled={isChecked}
              // Only digits 1-4 are meaningful, so anything else never reaches state.
              // Clearing the field must not persist an empty answer: ContinuePractice
              // counts answer keys, so a blank one reports an abandoned chapter as
              // in-progress and inflates its N-of-total.
              onChange={(e) => {
                const next = e.target.value.replace(/[^1-4]/g, "").slice(0, 4);
                if (next || given) setAnswer(question.question_number, next);
              }}
            />
          </div>
        ) : (
          <div className="np-options">
            {OPTION_KEYS.map((key) => (
              <PracticeOptionButton
                key={key}
                label={key}
                state={optionState(key)}
                disabled={isChecked}
                onClick={() => !isChecked && setAnswer(question.question_number, key)}
              >
                <MathContent html={question.options[key]} containerRef={containerRef} />
              </PracticeOptionButton>
            ))}
          </div>
        )}

        {verdict && (
          <p className="np-verdict" data-state={verdict.state}>
            {verdict.text}
          </p>
        )}

        {/*
          Conditioned on whether a solution is ON SCREEN, not on whether one was ever
          fetched. isChecked comes from persisted storage and sessionSolution from a
          useState that a reload clears, so the two disagreed the moment you came back:
          a tinted grid, no explanation, and no control left to get one. Re-fetching is
          safe — setCorrectAnswer early-returns when an answer is already recorded.
        */}
        {!sessionSolution && !answerUnavailable && (
          <button
            type="button"
            onClick={checkSolution}
            disabled={!canCheck || loading}
            className="ed-btn nk-btn-lg np-check"
            data-weight="primary"
          >
            {loading ? "Loading…" : isChecked ? "Show the explanation" : "Check answer"}
          </button>
        )}

        <p aria-live="polite" className="ed-sr-only">
          {sessionSolution
            ? `Answer checked. The correct answer is ${correctLetter ?? recordedAnswer ?? "shown below"}.`
            : ""}
        </p>

        {sessionSolution && (
          <section className="np-solution" aria-label="Explanation">
            <h2 className="np-solution__title">Explanation</h2>
            {sessionSolution.explanation ? (
              <p className="np-solution__text">
                <MathContent html={sessionSolution.explanation} containerRef={containerRef} />
              </p>
            ) : (
              <p className="np-solution__text np-solution__text--none">No explanation available.</p>
            )}
            {sessionSolution.solution_svg && (
              <div
                className="svg-diagram np-solution__figure"
                dangerouslySetInnerHTML={{ __html: sessionSolution.solution_svg }}
              />
            )}
          </section>
        )}

        <KeepAnswersStrip />

        <nav className="np-pager" aria-label="Questions">
          <button
            type="button"
            className="ed-btn"
            data-weight="secondary"
            onClick={() => currentNum > 1 && navigateTo(currentNum - 1)}
            disabled={currentNum <= 1}
          >
            ← Previous
          </button>
          <button
            type="button"
            className="ed-btn"
            data-weight="secondary"
            onClick={() => currentNum < questions.length && navigateTo(currentNum + 1)}
            disabled={currentNum >= questions.length}
          >
            Next →
          </button>
        </nav>
      </div>

      {/* Palette: a sticky column on desktop, a scrolling bar pinned to the bottom on phones */}
      <aside className="np-player__palette" aria-label="Question palette">
        <PracticePalette
          total={questions.length}
          getPillState={getPillState}
          currentNum={currentNum}
          onSelect={navigateTo}
          variant="sidebar"
        />
      </aside>
      <PracticePalette
        total={questions.length}
        getPillState={getPillState}
        currentNum={currentNum}
        onSelect={navigateTo}
        variant="bottom-bar"
      />
    </div>
  );
}
