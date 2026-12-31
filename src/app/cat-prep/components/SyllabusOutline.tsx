// SyllabusOutline — the syllabus as an outline beside the lesson page on desktop: sections, topics and subtopics, the open one marked
"use client";

import { useMemo, useState } from "react";
import type { Node } from "../models/node";
import { ProgressStatus } from "../models/progress";
import { syllabusNodeHref } from "../lib/nodeMetadata";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";
import { STATUS_STATE, STATUS_WORD } from "../lib/progressStatusCopy";
import LineBullet from "@/app/components/LineBullet";
import { isPlainClick } from "../lib/plainClick";

function subjectOf(subjects: Node[], topicId: number | null): number | null {
  if (topicId === null) return null;
  return subjects.find((s) => s.children?.some((t) => t.id === topicId))?.id ?? null;
}

function topicOf(subjects: Node[], nodeId: number | null): number | null {
  if (nodeId === null) return null;
  for (const subject of subjects) {
    for (const topic of subject.children ?? []) {
      if (topic.id === nodeId || topic.children?.some((st) => st.id === nodeId)) return topic.id;
    }
  }
  return null;
}

export default function SyllabusOutline({
  subjects,
  selectedId,
  progress,
  collapsed,
  onToggleCollapsed,
  onSelect,
}: {
  subjects: Node[];
  /** The node open in the reader. */
  selectedId: number | null;
  progress: Record<number, ProgressStatus>;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSelect: (node: Node) => void;
}) {
  // One topic open at a time: the reader's, until the reader opens one elsewhere or the reader picks another.
  const selectedTopicId = topicOf(subjects, selectedId);
  const [openTopicId, setOpenTopicId] = useState<number | null>(selectedTopicId);
  const [followedTopicId, setFollowedTopicId] = useState<number | null>(selectedTopicId);
  // The three sections sit side by side as tabs; the list shows one, the reader's unless another is picked.
  const [activeSubjectId, setActiveSubjectId] = useState<number | null>(
    () => subjectOf(subjects, selectedTopicId) ?? subjects[0]?.id ?? null
  );
  if (followedTopicId !== selectedTopicId) {
    setFollowedTopicId(selectedTopicId);
    setOpenTopicId(selectedTopicId);
    const subjectId = subjectOf(subjects, selectedTopicId);
    if (subjectId !== null) setActiveSubjectId(subjectId);
  }

  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Each section with its topics, and each topic with the subtopics the search leaves; empty ones dropped while searching.
  const sections = useMemo(
    () =>
      subjects
        .map((subject) => ({
          subject,
          topics: (subject.children ?? [])
            .map((topic) => ({
              topic,
              subtopics: (topic.children ?? []).filter((st) => !q || st.title.toLowerCase().includes(q)),
            }))
            .filter(({ subtopics }) => !q || subtopics.length > 0),
        }))
        .filter(({ topics }) => topics.length > 0),
    [subjects, q]
  );
  const subtopicCount = useMemo(
    () => subjects.reduce((n, s) => n + (s.children ?? []).reduce((m, t) => m + (t.children?.length ?? 0), 0), 0),
    [subjects]
  );

  if (collapsed) {
    return (
      <div className="nk-outline__rail">
        <button
          type="button"
          className="nk-outline__toggle"
          onClick={onToggleCollapsed}
          aria-expanded={false}
          aria-label="Show the syllabus outline"
          title="Show the syllabus outline"
        >
          ›
        </button>
      </div>
    );
  }

  return (
    <nav className="nk-outline__inner" aria-label="Syllabus outline">
      {/* Search and the collapse toggle share one row: the controls above the first topic stay short. */}
      <div className="nk-outline__head">
        <input
          type="search"
          className="nk-outline__search"
          placeholder={`Search ${subtopicCount} subtopics`}
          aria-label="Search subtopics"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className="nk-outline__toggle"
          onClick={onToggleCollapsed}
          aria-expanded={true}
          aria-label="Hide the syllabus outline"
          title="Hide the syllabus outline"
        >
          ‹
        </button>
      </div>

      {/* While searching, every section's matches show, so the tabs step aside. */}
      {!q && (
        <div className="nk-outline__tabs" role="group" aria-label="Section">
          {subjects.map((subject) => {
            const subs = (subject.children ?? []).flatMap((t) => t.children ?? []);
            const done = subs.filter((st) => progress[st.id] === ProgressStatus.COMPLETED).length;
            return (
              <button
                key={subject.id}
                type="button"
                className="nk-outline__tab"
                data-line={SUBJECT_LINE[subject.id]}
                aria-pressed={subject.id === activeSubjectId}
                title={SUBJECT_META[subject.id]?.label ?? subject.title}
                onClick={() => setActiveSubjectId(subject.id)}
              >
                <LineBullet subjectId={subject.id} size="sm" labelled={false} />
                <span className="nk-outline__tab-count" aria-label={`${done} of ${subs.length} done`}>
                  {done}/{subs.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {sections
        .filter(({ subject }) => q !== "" || subject.id === activeSubjectId)
        .map(({ subject, topics }) => {
        return (
          <section key={subject.id} className="nk-outline__section" data-line={SUBJECT_LINE[subject.id]}>
            {/* The tab names the section; while searching (tabs hidden) the results need the name. Not a
                heading: the outline is navigation, and the page's heading order belongs to the reader. */}
            {q ? (
              <p className="nk-outline__section-name">
                <LineBullet subjectId={subject.id} size="sm" labelled={false} />
                <span>{subject.title}</span>
              </p>
            ) : (
              <p className="ed-sr-only">{subject.title}</p>
            )}
            <ul className="nk-outline__topics">
              {topics.map(({ topic, subtopics }) => {
                const open = q ? true : openTopicId === topic.id;
                const all = topic.children ?? [];
                const done = all.filter((st) => progress[st.id] === ProgressStatus.COMPLETED).length;
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      className="nk-outline__topic"
                      aria-expanded={open}
                      data-current={topic.id === selectedTopicId || undefined}
                      onClick={() => setOpenTopicId(open ? null : topic.id)}
                    >
                      {/* A station on the line, as on the map: filled when every stop is read, half when some are. */}
                      <span
                        className="nk-roundel"
                        data-state={done === 0 ? "todo" : done === all.length ? "done" : "partial"}
                        aria-hidden="true"
                      />
                      <span className="nk-outline__topic-name">{topic.title}</span>
                      <span className="nk-outline__count" aria-label={`${done} of ${all.length} done`}>
                        {done}/{all.length}
                      </span>
                      <svg className="nk-outline__chev" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M3 4.5 L6 7.5 L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {open && (
                      <ul className="nk-outline__subs">
                        {subtopics.map((st) => {
                          const status = progress[st.id] ?? ProgressStatus.NOT_STARTED;
                          return (
                            <li key={st.id}>
                              <a
                                href={syllabusNodeHref(st.id)}
                                className="nk-outline__sub"
                                data-state={STATUS_STATE[status]}
                                aria-current={st.id === selectedId ? "page" : undefined}
                                onClick={(e) => {
                                  if (!isPlainClick(e)) return;
                                  e.preventDefault();
                                  onSelect(st);
                                }}
                              >
                                <span className="nk-outline__sub-name">{st.title}</span>
                                <span className="ed-sr-only">, {STATUS_WORD[status]}</span>
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {q && sections.length === 0 && <p className="nk-outline__empty">No subtopic matches “{query.trim()}”.</p>}
    </nav>
  );
}
