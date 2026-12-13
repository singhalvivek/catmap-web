// PracticeChapterRow — one stop on a practice topic: a chapter, its question count and its state
import Link from "next/link";
import type { PracticeChapter } from "@/constants/practiceChapters";
import type { ChapterProgress } from "../lib/practiceProgressSummary";

type StopState = "done" | "partial" | "todo";

const STATE_WORD: Record<StopState, string> = {
  done: "Done",
  partial: "In progress",
  todo: "Not started",
};

export default function PracticeChapterRow({
  chapter,
  href,
  progress,
}: {
  chapter: PracticeChapter;
  href: string;
  progress?: ChapterProgress;
}) {
  const done = progress?.doneUnits ?? 0;
  const totalUnits = progress?.totalUnits ?? 0;
  const answered = progress?.answered ?? 0;
  const state: StopState =
    totalUnits > 0 && done >= totalUnits ? "done" : answered > 0 ? "partial" : "todo";

  return (
    <Link
      href={href}
      className="np-stop"
      data-state={state}
      aria-label={`${chapter.name}, ${chapter.questionCount} questions, ${STATE_WORD[state]}`}
    >
      <span className="np-stop__dot" aria-hidden="true" />
      <span className="np-stop__name">{chapter.name}</span>
      <span className="np-stop__status" aria-hidden="true">
        {state === "todo" ? "" : STATE_WORD[state]}
      </span>
      <span className="np-stop__count" aria-hidden="true">
        {chapter.questionCount} questions
      </span>
    </Link>
  );
}
