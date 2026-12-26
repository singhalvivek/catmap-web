// ReviewQuestion — one spaced re-try: its passage or set if it has one, the question, an answer, Check, then the verdict and the solution
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import type { ReviewGradeResult, ReviewItem } from "@/app/cat-prep/models/review";
import { PracticeOptionButton, type OptionState } from "@/app/cat-prep/components/practice/PracticeOptionButton";
import SolveLayout from "@/app/cat-prep/components/practice/SolveLayout";
import TITAInput from "@/app/cat-prep/daily-dose/challenge/components/TITAInput";
import { dateIST, formatISTDate } from "@/lib/dateIST";
import ReviewContentView from "./ReviewContentView";
import { checkMyReview } from "./reviewApi";

/** How the re-try ended: graded, or skipped because the server no longer had it due (checked in another tab). */
export type ReviewOutcome = { qid: string; correct: boolean | null };

type CheckState =
  | { kind: "answering"; error: string | null }
  | { kind: "checking" }
  | { kind: "graded"; result: ReviewGradeResult }
  | { kind: "skipped" };

const JUMBLE_SEQUENCE = /^[1-4]{4}$/;
const isCompleteSequence = (value: string) => JUMBLE_SEQUENCE.test(value) && new Set(value).size === 4;

function whenLine(item: ReviewItem): string {
  const on = formatISTDate(dateIST(new Date(item.lastAt)));
  return item.retries === 0 ? `You got this wrong on ${on}` : `Re-try ${item.retries + 1} · last tried ${on}`;
}

export default function ReviewQuestion({
  user,
  item,
  position,
  total,
  onDone,
}: {
  user: User;
  item: ReviewItem;
  position: number;
  total: number;
  /** Called by the Next button once the question is graded or skipped. */
  onDone: (outcome: ReviewOutcome) => void;
}) {
  const [given, setGiven] = useState("");
  const [state, setState] = useState<CheckState>({ kind: "answering", error: null });
  const shownAt = useRef<number | null>(null);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);
  const locked = state.kind !== "answering";
  const result = state.kind === "graded" ? state.result : null;
  const canCheck = state.kind === "answering" && (item.answerKind === "jumble" ? isCompleteSequence(given) : given !== "");
  const isLast = position === total;

  async function check() {
    if (!canCheck) return;
    setState({ kind: "checking" });
    try {
      const timeSec = shownAt.current === null ? null : Math.round((Date.now() - shownAt.current) / 1000);
      const res = await checkMyReview(user, { qid: item.qid, given, timeSec });
      if (res.ok) setState({ kind: "graded", result: res.result });
      else if (res.notDue) setState({ kind: "skipped" });
      else setState({ kind: "answering", error: "Could not check your answer. Try again." });
    } catch {
      setState({ kind: "answering", error: "Could not reach StudyNaksha. Check your connection and try again." });
    }
  }

  function optionState(key: string): OptionState {
    if (result) {
      if (key === result.correctAnswer) return "correct";
      if (key === given) return "wrong";
      return "idle";
    }
    return key === given ? "selected" : "idle";
  }

  const answerArea: ReactNode =
    item.answerKind === "mcq" ? (
      <div className="np-options">
        {item.options?.map((o) => (
          <PracticeOptionButton key={o.key} label={o.key} state={optionState(o.key)} disabled={locked} onClick={() => !locked && setGiven(o.key)}>
            <ReviewContentView content={o.content} inline />
          </PracticeOptionButton>
        ))}
      </div>
    ) : item.answerKind === "jumble" ? (
      <div>
        <ol className="np-jumble">
          {item.options?.map((o) => (
            <li key={o.key} className="np-jumble__item">
              <span className="np-jumble__num">{o.key}</span>
              <span>
                <ReviewContentView content={o.content} inline />
              </span>
            </li>
          ))}
        </ol>
        <label htmlFor="review-sequence" className="np-jumble__label">
          Your order, for example 2413
        </label>
        <input
          id="review-sequence"
          className="ed-field np-jumble__input"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={given}
          disabled={locked}
          onChange={(e) => setGiven(e.target.value.replace(/[^1-4]/g, "").slice(0, 4))}
        />
      </div>
    ) : (
      <TITAInput value={given === "" ? null : parseFloat(given)} onChange={(v) => setGiven(v == null ? "" : String(v))} disabled={locked} />
    );

  const verdict =
    state.kind === "skipped" ? (
      <p className="np-verdict" data-state="caution">
        This one was already checked today, so it is skipped here.
      </p>
    ) : result ? (
      <>
        <p className="np-verdict" data-state={result.correct ? "correct" : "wrong"}>
          {result.correct
            ? "Correct"
            : item.answerKind === "jumble"
              ? `Not quite. The correct order is ${result.correctAnswer}`
              : `Not quite. The answer is ${result.correctAnswer}`}
        </p>
        {!result.correct && item.lessonHref && (
          <p className="pf-foot">
            Still unsure of the idea?{" "}
            <Link href={item.lessonHref} className="pf-link" target="_blank">
              Revise this topic
            </Link>{" "}
            (opens in a new tab, so you keep your place here).
          </p>
        )}
      </>
    ) : null;

  const questionBlock = (
    <div>
      <p className="np-qhead">
        <span className="np-qhead__num">
          Question {position} of {total}
        </span>
        <span className="nk-tag">{item.section}</span>
      </p>
      <p className="pf-hint rv-when">{whenLine(item)}</p>

      <div className="np-qtext">
        <ReviewContentView content={item.question} textClass={item.material ? "rv-para np-qtext--compact" : "rv-para"} />
      </div>

      {answerArea}

      {state.kind === "answering" && state.error && (
        <p className="ed-notice" data-state="wrong" role="alert">
          {state.error}
        </p>
      )}

      {(state.kind === "answering" || state.kind === "checking") && (
        <button type="button" onClick={check} disabled={!canCheck} className="ed-btn nk-btn-lg np-check" data-weight="primary">
          {state.kind === "checking" ? "Checking…" : "Check answer"}
        </button>
      )}

      {verdict}

      <p aria-live="polite" className="ed-sr-only">
        {result ? (result.correct ? "Correct." : `Incorrect. The correct answer is ${result.correctAnswer}.`) : ""}
      </p>

      {result && (
        <section className="np-solution" aria-label="Solution">
          <h2 className="np-solution__title">Solution</h2>
          {result.solution ? (
            <ReviewContentView content={result.solution} textClass="np-solution__text" />
          ) : (
            <p className="np-solution__text np-solution__text--none">No explanation is available for this question.</p>
          )}
        </section>
      )}

      {locked && state.kind !== "checking" && (
        <div className="rv-next">
          <button
            type="button"
            className="ed-btn nk-btn-lg"
            data-weight="primary"
            onClick={() => onDone({ qid: item.qid, correct: result ? result.correct : null })}
          >
            {isLast ? "See how you did" : "Next question →"}
          </button>
        </div>
      )}
    </div>
  );

  if (!item.material) return <div className="np-player__main">{questionBlock}</div>;

  return (
    <SolveLayout
      materialLabel={item.material.label}
      material={
        <div className="np-passage">
          <ReviewContentView content={item.material.content} textClass="np-passage__set" />
        </div>
      }
      questions={questionBlock}
    />
  );
}
