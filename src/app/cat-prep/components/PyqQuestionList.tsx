// PyqQuestionList — past-paper questions on one ruled column under their passages, each answerable with its solution
"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import type { PyqSolvedQuestion } from "@/app/cat-prep/models/pyq";
import { buildComprehensionGroups, hasExplanation, letterFromIndex, pyqAnswerKey, pyqQuestionAnchorId } from "@/lib/pyqPresentation";
import PyqInlineContent, { PyqPassage } from "./PyqInlineContent";
import { PYQ_QUESTION_ANCHOR_PREFIX } from "@/constants/routes";
import type { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import TITAInput from "@/app/cat-prep/daily-dose/challenge/components/TITAInput";
import KeepAnswersStrip from "@/app/cat-prep/components/practice/KeepAnswersStrip";
import { markChecked, useLastCheckedAnchor } from "@/app/cat-prep/lib/keepAnswersPrompt";
import ConceptBehind from "@/app/cat-prep/components/revision/ConceptBehind";
import { NO_ANSWER_SENTINEL, answersMatch } from "../lib/practiceProgressStore";
import { inlineLoneMath } from "@/lib/mathDelimiters";

export type PyqProgress = ReturnType<typeof usePracticeProgress>;

/** The paper a list's questions come from, for a page that mixes papers: its name and its page. */
export type PyqQuestionSource = { name: string; href: string };

function resolveCorrectKey(question: PyqSolvedQuestion): string {
  return pyqAnswerKey(question) ?? NO_ANSWER_SENTINEL;
}

function QuestionBlock({
  question,
  anchorId,
  source,
  given,
  correctKey,
  onAnswer,
  onCheck,
}: {
  question: PyqSolvedQuestion;
  anchorId: string;
  source?: PyqQuestionSource;
  given: string | undefined;
  correctKey: string | undefined;
  onAnswer: (value: string) => void;
  onCheck: () => void;
}) {
  const isChecked = !!correctKey;
  // Explanation images load only once the reader opens the explanation (or checks the answer,
  // which opens it): most readers open few, and each image is a CDN request.
  const [explanationOpened, setExplanationOpened] = useState(false);
  const explained = hasExplanation(question);

  function optionState(key: string): OptionState {
    if (correctKey) {
      if (key === correctKey) return "correct";
      if (key === given) return "wrong";
      return "idle";
    }
    return given === key ? "selected" : "idle";
  }

  const titaGiven = given ? parseFloat(given) : null;
  const titaIsRight =
    isChecked && !!correctKey && !!given && correctKey !== NO_ANSWER_SENTINEL && answersMatch(given, correctKey);
  const mcqIsRight = isChecked && given === correctKey;
  const isRight = question.type === "mcq" ? mcqIsRight : titaIsRight;

  return (
    <article id={anchorId} className="nk-pq">
      <h4 className="nk-pq__num">
        {source ? (
          // The question's own anchor on its paper's page, which always uses the default prefix.
          <Link href={`${source.href}#${pyqQuestionAnchorId(question.section, question.questionNumber)}`} prefetch={false}>
            {source.name} · Q{question.questionNumber}
          </Link>
        ) : (
          <>Question {question.questionNumber}</>
        )}
      </h4>

      <PyqInlineContent
        text={question.text}
        imageUrls={question.imageUrls}
        imagePositions={question.imagePositions}
        textClass="nk-pq__text"
      />

      <div className="nk-pq__answers">
        {question.type === "mcq" && question.options ? (
          question.options.map((opt) => {
            const key = letterFromIndex(opt.index);
            return (
              <PracticeOptionButton
                key={opt.index}
                label={key}
                state={optionState(key)}
                disabled={isChecked}
                onClick={() => !isChecked && onAnswer(key)}
              >
                <div>
                  {opt.text && inlineLoneMath(opt.text)}
                  {opt.imageUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" loading="lazy" className="nk-pq__opt-img" />
                  ))}
                </div>
              </PracticeOptionButton>
            );
          })
        ) : (
          <TITAInput
            value={titaGiven}
            onChange={(v) => onAnswer(v == null ? "" : String(v))}
            disabled={isChecked}
          />
        )}
      </div>

      {!isChecked ? (
        <button
          type="button"
          onClick={onCheck}
          disabled={!given}
          className="ed-btn nk-pq__check"
          data-weight="primary"
        >
          Check answer
        </button>
      ) : (
        <p className="nk-pq__verdict" data-state={isRight ? "correct" : "wrong"}>
          <span aria-hidden="true">{isRight ? "✓" : "✗"}</span>{" "}
          {isRight ? "Correct" : `Not quite. The answer is ${correctKey}`}
        </p>
      )}

      <details
        className="nk-pq__solution"
        open={isChecked}
        onToggle={(e) => {
          if (e.currentTarget.open) setExplanationOpened(true);
        }}
      >
        <summary className="nk-pq__summary">{explained ? "Answer and explanation" : "Answer"}</summary>
        <div className="nk-read nk-pq__explain">
          <p className="nk-pq__answer">
            Answer: <span className="nk-pq__key">{resolveCorrectKey(question)}</span>
          </p>
          {/* Without one (XAT's explanations arrive after its keys) the key stands alone. */}
          {explained && (
            <PyqInlineContent
              text={question.explanation.text}
              imageUrls={question.explanation.imageUrls}
              imagePositions={question.explanation.imagePositions}
              textClass="nk-pq__para"
              showImages={explanationOpened || isChecked}
            />
          )}
          <ConceptBehind concepts={question.explanation.concepts} />
        </div>
      </details>
    </article>
  );
}

/**
 * All of `questions` must come from one paper: progress is keyed by question number, and
 * the caller's `progress` is that paper's. `anchorPrefix` keeps question ids unique when
 * several papers share a page, and `source` then labels each question with its paper.
 */
export default function PyqQuestionList({
  questions,
  progress,
  anchorPrefix = PYQ_QUESTION_ANCHOR_PREFIX,
  source,
}: {
  questions: PyqSolvedQuestion[];
  progress: PyqProgress;
  anchorPrefix?: string;
  source?: PyqQuestionSource;
}) {
  const { answers, correctAnswers, setAnswer, setCorrectAnswer } = progress;
  // The sign-in strip goes under the question just checked, where the reader is looking;
  // in a 66-question paper anywhere else it would be off screen.
  const lastChecked = useLastCheckedAnchor();

  return (
    <div className="nk-pq-list">
      {buildComprehensionGroups(questions).map((group) => (
        <div key={group.questions[0].id} className="nk-pq-group">
          <PyqPassage group={group} />

          {group.questions.map((question) => {
            const anchorId = pyqQuestionAnchorId(question.section, question.questionNumber, anchorPrefix);
            return (
              <Fragment key={question.id}>
                <QuestionBlock
                  question={question}
                  anchorId={anchorId}
                  source={source}
                  given={answers[question.questionNumber]}
                  correctKey={correctAnswers[question.questionNumber]}
                  onAnswer={(value) => setAnswer(question.questionNumber, value)}
                  onCheck={() => {
                    setCorrectAnswer(question.questionNumber, resolveCorrectKey(question));
                    markChecked(anchorId);
                  }}
                />
                {lastChecked === anchorId && <KeepAnswersStrip />}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
}
