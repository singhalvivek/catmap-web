// RcPlayer — an RC passage beside its questions, with paragraph summaries, checking and saved progress
"use client";

import { useState } from "react";
import type { RcPassage, RcQuestionSolution, OptionsMap } from "@/app/cat-prep/models/practice";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import SolveLayout from "@/app/cat-prep/components/practice/SolveLayout";
import KeepAnswersStrip from "@/app/cat-prep/components/practice/KeepAnswersStrip";
import QuestionSwitch from "@/app/cat-prep/components/practice/QuestionSwitch";
import { answerState } from "@/app/cat-prep/components/practice/answerState";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import { RC_CHAPTER_SLUG } from "@/constants/practiceChapters";

type OptionKey = keyof OptionsMap;
const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];
const RC_BASE = `/cat-prep/practice/varc/${RC_CHAPTER_SLUG}`;

export default function RcPlayer({
  passage,
  totalPassages,
  storageKey,
}: {
  passage: RcPassage;
  totalPassages: number;
  storageKey: string;
}) {
  const [currentQ, setCurrentQ] = useState(1);
  const { answers, correctAnswers, setAnswer, setCorrectAnswer } = usePracticeProgress(storageKey, PRACTICE_FEATURE.varcRc);
  const [sessionSolutions, setSessionSolutions] = useState<Record<number, RcQuestionSolution>>({});
  const [loading, setLoading] = useState(false);
  const [openSummary, setOpenSummary] = useState<number | null>(null);

  const question = passage.questions.find((q) => q.number === currentQ) ?? passage.questions[0];
  const isChecked = question ? !!correctAnswers[question.number] : false;
  const sessionSolution = question ? (sessionSolutions[question.number] ?? null) : null;

  async function checkAnswer() {
    if (!question || !answers[question.number]) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/practice/rcs/${passage.rc_number}/solution/${question.number}`
      );
      if (res.ok) {
        const data = (await res.json()) as RcQuestionSolution;
        setSessionSolutions((prev) => ({ ...prev, [question.number]: data }));
        setCorrectAnswer(question.number, data.correct_answer);
      }
    } finally {
      setLoading(false);
    }
  }

  function optionState(key: OptionKey): OptionState {
    if (!question) return "idle";
    const correctLetter = correctAnswers[question.number] as OptionKey | undefined;
    if (correctLetter) {
      if (key === correctLetter) return "correct";
      if ((answers[question.number] as OptionKey | undefined) === key) return "wrong";
      return "idle";
    }
    return (answers[question.number] as OptionKey | undefined) === key ? "selected" : "idle";
  }

  // JSX variables instead of inline component definitions, so React does not remount them.
  const passageContent = (
    <div className="np-passage">
      {passage.passage_paragraphs.map((para, idx) => {
        const summary = passage.para_summaries[idx];
        const open = openSummary === idx;
        return (
          <div key={idx} className="rc-para">
            <div className="rc-para__row">
              {/*
                A real disclosure: on a phone, which is where RC actually gets read, a hover
                summary could not be opened at all. A paragraph with no summary is a plain
                span rather than a dead button.
              */}
              {summary ? (
                <button
                  type="button"
                  className="rc-para__marker"
                  aria-expanded={open}
                  aria-controls={`rc-summary-${idx}`}
                  onClick={() => setOpenSummary(open ? null : idx)}
                >
                  {idx + 1}
                  <span className="ed-sr-only">
                    {open ? "Hide" : "Show"} the summary of paragraph {idx + 1}
                  </span>
                </button>
              ) : (
                <span className="rc-para__marker" data-inert="true" aria-hidden="true">
                  {idx + 1}
                </span>
              )}
              <p className="rc-para__text">{para}</p>
            </div>
            {summary && open && (
              <p id={`rc-summary-${idx}`} className="rc-para__summary">
                {summary}
              </p>
            )}
          </div>
        );
      })}
      {passage.para_summaries.some(Boolean) && (
        <p className="np-passage__hint">Open a paragraph number for its one-line summary</p>
      )}
    </div>
  );

  const questionsContent = (
    <div>
      <QuestionSwitch
        numbers={passage.questions.map((q) => q.number)}
        current={currentQ}
        stateOf={(num) => answerState(answers[num], correctAnswers[num])}
        onSelect={setCurrentQ}
      />

      <p className="np-qtext np-qtext--compact">{question?.question}</p>

      <div className="np-options">
        {question && OPTION_KEYS.map((key) => (
          <PracticeOptionButton
            key={key}
            label={key}
            state={optionState(key)}
            disabled={isChecked}
            onClick={() => !isChecked && setAnswer(question.number, key)}
          >
            {question.options[key]}
          </PracticeOptionButton>
        ))}
      </div>

      {/*
        Conditioned on whether a solution is ON SCREEN, not on whether one was ever
        fetched. isChecked is persisted and sessionSolution is not, so after a reload a
        checked question showed a tinted grid, no explanation and no control to get one.
        Re-fetching is safe: setCorrectAnswer early-returns when an answer is recorded.
      */}
      {!sessionSolution && (
        <button
          type="button"
          onClick={checkAnswer}
          disabled={!question || !answers[question.number] || loading}
          className="ed-btn nk-btn-lg np-check"
          data-weight="primary"
        >
          {loading ? "Loading…" : isChecked ? "Show the explanation" : "Check answer"}
        </button>
      )}

      <p aria-live="polite" className="ed-sr-only">
        {sessionSolution && question
          ? `Answer checked. The correct answer is ${correctAnswers[question.number] ?? "shown below"}.`
          : ""}
      </p>

      {sessionSolution && question && sessionSolution.explanation && (
        <section className="np-solution" aria-label="Explanation">
          <h2 className="np-solution__title">Explanation</h2>
          {sessionSolution.explanation.split("\n").map((line, i) => (
            <p key={i} className="np-solution__text">
              {line}
            </p>
          ))}
        </section>
      )}

      <KeepAnswersStrip />
    </div>
  );

  return (
    <SolveLayout
      materialLabel="Passage"
      material={passageContent}
      questions={questionsContent}
      prev={
        passage.rc_number > 1
          ? { href: `${RC_BASE}/${passage.rc_number - 1}`, label: `Passage ${passage.rc_number - 1}` }
          : undefined
      }
      next={
        passage.rc_number < totalPassages
          ? { href: `${RC_BASE}/${passage.rc_number + 1}`, label: `Passage ${passage.rc_number + 1}` }
          : undefined
      }
    />
  );
}
