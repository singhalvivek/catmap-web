// DilrPlayer — a DILR set beside its questions, with the full solution once checked, and saved progress
"use client";

import { useState } from "react";
import type { DilrSet, DilrSolution, OptionsMap } from "@/app/cat-prep/models/practice";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import SolveLayout from "@/app/cat-prep/components/practice/SolveLayout";
import KeepAnswersStrip from "@/app/cat-prep/components/practice/KeepAnswersStrip";
import QuestionSwitch from "@/app/cat-prep/components/practice/QuestionSwitch";
import { answerState } from "@/app/cat-prep/components/practice/answerState";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";

type OptionKey = keyof OptionsMap;
const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export default function DilrPlayer({
  set,
  chapterSlug,
  totalSets,
  storageKey,
}: {
  set: DilrSet;
  chapterSlug: string;
  totalSets: number;
  storageKey: string;
}) {
  const [currentQ, setCurrentQ] = useState(1);
  const { answers, correctAnswers, setAnswer, setCorrectAnswer } = usePracticeProgress(storageKey, PRACTICE_FEATURE.dilr);
  const [sessionSolution, setSessionSolution] = useState<DilrSolution | null>(null);
  const [loading, setLoading] = useState(false);

  const question = set.questions.find((q) => q.number === currentQ) ?? set.questions[0];
  const isChecked = question ? !!correctAnswers[question.number] : false;

  async function checkAnswer() {
    if (!question || !answers[question.number]) return;
    setLoading(true);
    try {
      let sol = sessionSolution;
      if (!sol) {
        const res = await fetch(
          `/api/practice/dilr/${set.set_number}/solution?chapter=${encodeURIComponent(set.chapter)}`
        );
        if (!res.ok) return;
        sol = (await res.json()) as DilrSolution;
        setSessionSolution(sol);
      }
      setCorrectAnswer(question.number, sol.answers[question.number]);
    } finally {
      setLoading(false);
    }
  }

  function optionState(qNum: number, key: OptionKey): OptionState {
    const correctLetter = correctAnswers[qNum] as OptionKey | undefined;
    if (correctLetter) {
      if (key === correctLetter) return "correct";
      if ((answers[qNum] as OptionKey | undefined) === key) return "wrong";
      return "idle";
    }
    return (answers[qNum] as OptionKey | undefined) === key ? "selected" : "idle";
  }

  // JSX variables instead of inline component definitions, so React does not remount them.
  const setContent = (
    <div className="np-passage">
      <p className="np-passage__set">{set.passage}</p>
      {set.question_svg && (
        <div className="svg-diagram" dangerouslySetInnerHTML={{ __html: set.question_svg }} />
      )}
    </div>
  );

  const questionsContent = (
    <div>
      <QuestionSwitch
        numbers={set.questions.map((q) => q.number)}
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
            state={optionState(question.number, key)}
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

        Both halves, unlike the sibling players: one DilrSolution covers the whole SET, so
        "a solution is on screen" is the set being fetched AND this question being recorded.
        Testing sessionSolution alone made checking Q1 remove the control from Q2, Q3 and
        Q4, leaving them permanently ungradable.
      */}
      {!(sessionSolution && isChecked) && (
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
        {sessionSolution && isChecked && question
          ? `Answer checked. The correct answer is ${correctAnswers[question.number] ?? "shown below"}.`
          : ""}
      </p>

      {sessionSolution && isChecked && (
        <section className="np-solution" aria-label="Full solution">
          <h2 className="np-solution__title">Full solution</h2>
          <p className="np-solution__text">{sessionSolution.solution_text}</p>
          {sessionSolution.solution_svg && (
            <div
              className="svg-diagram np-solution__figure"
              dangerouslySetInnerHTML={{ __html: sessionSolution.solution_svg }}
            />
          )}
        </section>
      )}

      <KeepAnswersStrip />
    </div>
  );

  const setHref = (n: number) => `/cat-prep/practice/dilr/${chapterSlug}/${n}`;

  return (
    <SolveLayout
      materialLabel="The set"
      material={setContent}
      questions={questionsContent}
      prev={set.set_number > 1 ? { href: setHref(set.set_number - 1), label: `Set ${set.set_number - 1}` } : undefined}
      next={
        set.set_number < totalSets
          ? { href: setHref(set.set_number + 1), label: `Set ${set.set_number + 1}` }
          : undefined
      }
    />
  );
}
