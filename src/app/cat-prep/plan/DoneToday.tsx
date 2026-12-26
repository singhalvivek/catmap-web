// DoneToday — one quiet line above Up next with what the student has already done today, so finished work is ticked off
import type { DoneToday as DoneTodayData } from "@/app/cat-prep/models/learner";

/** Topics named before the rest are summed up as "and N more". */
const NAMED_TOPICS = 3;

export default function DoneToday({ done }: { done: DoneTodayData }) {
  const answered = done.topics.reduce((sum, t) => sum + t.answered, 0);
  if (answered === 0 && done.reviews === 0 && done.tests === 0) return null;
  const named = done.topics.slice(0, NAMED_TOPICS).map((t) => `${t.name}: ${t.answered} done, ${t.correct} right`);
  const more = done.topics.length - named.length;
  const parts = [
    ...(done.tests > 0 ? [`${done.tests} timed test${done.tests === 1 ? "" : "s"}`] : []),
    ...named,
    ...(more > 0 ? [`${more} more`] : []),
    ...(done.reviews > 0 ? [`${done.reviews} re-tr${done.reviews === 1 ? "y" : "ies"}`] : []),
  ];
  return (
    <p className="pl-done-today">
      <strong>Done today ✓</strong> {parts.join(" · ")}
    </p>
  );
}
