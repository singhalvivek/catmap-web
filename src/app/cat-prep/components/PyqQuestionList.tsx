// PyqQuestionList — past-paper questions on one ruled column under their passages, each answerable with its solution
"use client";

import { Fragment, useState } from "react";
import type { PyqSolvedQuestion } from "@/app/cat-prep/models/pyq";
import { interleaveImages } from "@/lib/interleaveImages";
import { buildComprehensionGroups, letterFromIndex, pyqQuestionAnchorId } from "@/lib/pyqPresentation";
import { PYQ_QUESTION_ANCHOR_PREFIX } from "@/constants/routes";
import type { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import TITAInput from "@/app/cat-prep/daily-dose/challenge/components/TITAInput";
import KeepAnswersStrip from "@/app/cat-prep/components/practice/KeepAnswersStrip";
import { markChecked, useLastCheckedAnchor } from "@/app/cat-prep/lib/keepAnswersPrompt";
import ConceptBehind from "@/app/cat-prep/components/revision/ConceptBehind";
import { NO_ANSWER_SENTINEL, answersMatch } from "../lib/practiceProgressStore";

export type PyqProgress = ReturnType<typeof usePracticeProgress>;

// Renders scraped text with its images interleaved at their original positions
// (see interleaveImages); falls back to text-then-appended-images when a block has
// no positions. Text is a plain node — MathJax reads it from the DOM. With `showImages`
// false the text still renders (crawlers read it) but no image is requested.
function InlineContent({
  text,
  imageUrls,
  imagePositions,
  textClass,
  showImages = true,
}: {
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  textClass: string;
  showImages?: boolean;
}) {
  const items = interleaveImages(text ?? "", imageUrls ?? [], imagePositions);
  return (
    <>
      {items.map((item) =>
        item.kind === "text" ? (
          <p key={item.key} className={textClass}>
            {item.value}
          </p>
        ) : showImages ? (
          // image origin is scraper-supplied and unknown at build time — next/image
          // needs pre-configured remotePatterns, so a plain img is used here
          // eslint-disable-next-line @next/next/no-img-element
          <img key={item.key} src={item.url} alt="" loading="lazy" className="nk-pq__img" />
        ) : null
      )}
    </>
  );
}

function resolveCorrectKey(question: PyqSolvedQuestion): string {
  if (question.type === "mcq") {
    return question.correctOptionIndex != null
      ? letterFromIndex(question.correctOptionIndex)
      : NO_ANSWER_SENTINEL;
  }
  return question.correctAnswer ?? NO_ANSWER_SENTINEL;
}

function QuestionBlock({
  question,
  anchorId,
  given,
  correctKey,
  onAnswer,
  onCheck,
}: {
  question: PyqSolvedQuestion;
  anchorId: string;
  given: string | undefined;
  correctKey: string | undefined;
  onAnswer: (value: string) => void;
  onCheck: () => void;
}) {
  const isChecked = !!correctKey;
  // Explanation images load only once the reader opens the explanation (or checks the answer,
  // which opens it): most readers open few, and each image is a CDN request.
  const [explanationOpened, setExplanationOpened] = useState(false);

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
      <h4 className="nk-pq__num">Question {question.questionNumber}</h4>

      <InlineContent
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
                  {opt.text}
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
        <summary className="nk-pq__summary">Answer and explanation</summary>
        <div className="nk-read nk-pq__explain">
          <p className="nk-pq__answer">
            Answer: <span className="nk-pq__key">{resolveCorrectKey(question)}</span>
          </p>
          {question.explanation.text || question.explanation.imageUrls.length > 0 ? (
            <InlineContent
              text={question.explanation.text}
              imageUrls={question.explanation.imageUrls}
              imagePositions={question.explanation.imagePositions}
              textClass="nk-pq__para"
              showImages={explanationOpened || isChecked}
            />
          ) : (
            <p className="nk-pq__para">No explanation is available for this question.</p>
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
 * several papers share a page.
 */
export default function PyqQuestionList({
  questions,
  progress,
  anchorPrefix = PYQ_QUESTION_ANCHOR_PREFIX,
}: {
  questions: PyqSolvedQuestion[];
  progress: PyqProgress;
  anchorPrefix?: string;
}) {
  const { answers, correctAnswers, setAnswer, setCorrectAnswer } = progress;
  // The sign-in strip goes under the question just checked, where the reader is looking;
  // in a 66-question paper anywhere else it would be off screen.
  const lastChecked = useLastCheckedAnchor();

  return (
    <div className="nk-pq-list">
      {buildComprehensionGroups(questions).map((group) => (
        <div key={group.questions[0].id} className="nk-pq-group">
          {group.comprehensionText && (
            <div className="nk-pq-passage">
              <h3 className="nk-pq-passage__title">
                Passage for questions {group.questions[0].questionNumber}–
                {group.questions[group.questions.length - 1].questionNumber}
              </h3>
              <InlineContent
                text={group.comprehensionText}
                imageUrls={group.comprehensionImages}
                imagePositions={group.comprehensionImagePositions}
                textClass="nk-pq-passage__text"
              />
            </div>
          )}

          {group.questions.map((question) => {
            const anchorId = pyqQuestionAnchorId(question.section, question.questionNumber, anchorPrefix);
            return (
              <Fragment key={question.id}>
                <QuestionBlock
                  question={question}
                  anchorId={anchorId}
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
