// PracticeSurface — the Practice tab's body on /cat-prep/practice: next set, section lines, chapters as stations
"use client";

import Link from "next/link";
import type { Node } from "../models/node";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";
import LineBullet from "@/app/components/LineBullet";
import ContinuePractice from "./ContinuePractice";
import PracticeTopicRow from "./PracticeTopicRow";
import PyqTopicCard from "./PyqTopicCard";
import { practiceChapterHref } from "./practice/practiceHref";
import { getPracticeSubject, practiceTopicLabel, type PracticeSubject } from "@/constants/practiceChapters";
import type { usePracticeMasterySummary } from "../lib/usePracticeMasterySummary";

/** The first chapter of a practice subject, with the route that opens it. */
function firstChapterOf(subject: PracticeSubject | undefined) {
  if (!subject) return null;
  for (const topic of subject.topics) {
    const chapter = topic.chapters[0];
    if (!chapter) continue;
    return {
      name: chapter.name,
      topic: practiceTopicLabel(topic),
      questionCount: chapter.questionCount,
      href: practiceChapterHref(subject.section, topic.slug, chapter.slug),
    };
  }
  return null;
}

export default function PracticeSurface({
  subjects,
  activeSubjectId,
  onSelectSubject,
  mastery,
}: {
  subjects: Node[];
  activeSubjectId: number;
  /** Switches the section; RoadmapContent owns the choice and its analytics event. */
  onSelectSubject: (subject: Node) => void;
  mastery: ReturnType<typeof usePracticeMasterySummary>;
}) {
  const practiceSubject = getPracticeSubject(activeSubjectId);
  const firstChapter = firstChapterOf(practiceSubject);

  return (
    <div>
      {/* One row on top: where to begin (only before anything is practised) and the
          past-papers-by-topic service beside it, instead of two stacked callouts. */}
      <section className="np-next" aria-label="Where to begin">
        {mastery.done === 0 && firstChapter ? (
          <div className="np-next__main">
            <span className="np-next__label">Start here</span>
            <Link href={firstChapter.href} className="np-next__go">
              {firstChapter.name}
            </Link>
            <span className="np-next__meta">
              {firstChapter.topic}, {firstChapter.questionCount} questions with worked answers. No
              account needed
            </span>
          </div>
        ) : (
          <div className="np-next__main">
            <span className="np-next__label">Practice</span>
            <span className="np-next__meta">
              {mastery.done} of {mastery.total} sets practised across the three sections
            </span>
          </div>
        )}
        <PyqTopicCard />
      </section>

      <ContinuePractice />

      {/* The three sections as lines, the same platform signs Learn uses. */}
      <div className="nk-lines" role="group" aria-label="CAT sections">
        {subjects.map((subject) => {
          const meta = SUBJECT_META[subject.id];
          const sub = getPracticeSubject(subject.id);
          if (!meta || !sub) return null;
          const tally = mastery.bySection[sub.section];
          const chapters = sub.topics.reduce((n, t) => n + t.chapters.length, 0);
          const pct = tally.total > 0 ? Math.round((tally.done / tally.total) * 100) : 0;
          return (
            <button
              key={subject.id}
              type="button"
              className="nk-lines__tab"
              data-line={SUBJECT_LINE[subject.id]}
              aria-pressed={activeSubjectId === subject.id}
              aria-label={`${meta.abbr}, ${meta.label}, ${pct}% practised`}
              onClick={() => onSelectSubject(subject)}
            >
              <LineBullet subjectId={subject.id} size="lg" labelled={false} />
              <span className="nk-lines__text">
                <span className="nk-lines__name">{meta.label}</span>
                <span className="nk-lines__meta">
                  {tally.done > 0
                    ? `${tally.done} of ${tally.total} sets practised`
                    : `${chapters} chapters`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {!practiceSubject ? (
        <p className="ed-empty">No practice sets for this subject yet.</p>
      ) : (
        <div className="np-route" data-line={SUBJECT_LINE[activeSubjectId]} key={activeSubjectId}>
          {practiceSubject.topics.map((topic) => (
            <PracticeTopicRow
              key={topic.slug}
              topic={topic}
              summary={mastery}
              section={practiceSubject.section}
            />
          ))}
        </div>
      )}
    </div>
  );
}
