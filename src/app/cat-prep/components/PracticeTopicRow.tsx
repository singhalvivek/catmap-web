// PracticeTopicRow — one practice topic as a station on the section's line, its chapters as stops
import { practiceTopicLabel, type PracticeSubject, type PracticeTopic } from "@/constants/practiceChapters";
import PracticeChapterRow from "./PracticeChapterRow";
import { practiceChapterHref } from "./practice/practiceHref";
import { chapterKey, type PracticeSummary } from "../lib/practiceProgressSummary";

export default function PracticeTopicRow({
  topic,
  section,
  summary,
}: {
  topic: PracticeTopic;
  section: PracticeSubject["section"];
  summary: PracticeSummary;
}) {
  const label = practiceTopicLabel(topic);
  const totalQuestions = topic.chapters.reduce((s, c) => s + c.questionCount, 0);
  const chapters = topic.chapters.map((chapter) => ({
    chapter,
    progress: summary.byChapter[chapterKey(section, topic.slug, chapter.slug)],
  }));

  const doneUnits = chapters.reduce((n, c) => n + (c.progress?.doneUnits ?? 0), 0);
  const totalUnits = chapters.reduce((n, c) => n + (c.progress?.totalUnits ?? 0), 0);
  const pct = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 0;
  const state = pct === 100 ? "done" : pct > 0 ? "partial" : "todo";

  // Open, not an accordion: a catalogue is scanned, and the old collapsed rows hid every
  // chapter of DILR and VARC behind a single row that repeated the tab's own name.
  return (
    <section className="np-topic" aria-label={label}>
      <h3 className="np-topic__head">
        <span className="nk-roundel" data-state={state} aria-hidden="true" />
        <span className="np-topic__name">{label}</span>
        <span className="np-topic__meta">
          {topic.chapters.length} {topic.chapters.length === 1 ? "chapter" : "chapters"},{" "}
          {totalQuestions} questions
          {/* Kept whole, so a narrow phone never leaves "practised" alone on a line. */}
          {pct > 0 && <span className="np-topic__progress">, {pct}% practised</span>}
        </span>
      </h3>
      <ol className="np-topic__stops">
        {chapters.map(({ chapter, progress }) => (
          <li key={chapter.slug}>
            <PracticeChapterRow
              chapter={chapter}
              progress={progress}
              href={practiceChapterHref(section, topic.slug, chapter.slug)}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
