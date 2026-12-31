// ReaderStudyLinks — under a subtopic's description: how often CAT asked it, then its short notes, practice and past-paper questions
"use client";

import Link from "next/link";
import type { SubtopicStudy } from "../../lib/subtopicStudy";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT, READER_STUDY_LINK } from "@/constants/analyticsEvents";

export default function ReaderStudyLinks({
  study,
  subtopicId,
  onOpenShortNotes,
}: {
  study: SubtopicStudy;
  subtopicId: number;
  /** Null when the subtopic has no short notes. */
  onOpenShortNotes: (() => void) | null;
}) {
  const { recent, practice, pyq } = study;
  if (!recent && !practice && !pyq && !onOpenShortNotes) return null;

  const track = (kind: string) =>
    trackEvent(ANALYTICS_EVENT.readerStudyLinkClicked, { kind, subtopic_id: String(subtopicId) });

  return (
    <div className="nk-reader__section nk-study-links">
      {recent && (
        <p className="nk-reader__prose nk-study-links__recent">
          CAT asked {recent.questions} questions on {recent.label} in its {recent.from}–{recent.to} papers.
        </p>
      )}
      <div className="nk-study-links__row">
        {onOpenShortNotes && (
          <button
            type="button"
            className="ed-btn"
            data-weight="primary"
            onClick={() => {
              track(READER_STUDY_LINK.shortNotes);
              onOpenShortNotes();
            }}
          >
            Start with the short notes
          </button>
        )}
        {practice && (
          // The chapter can be broader than the subtopic ("Linear & Quadratic Equations"), so the button
          // keeps a short name and the title carries the chapter's.
          <Link
            href={practice.href}
            className="ed-btn"
            data-weight="secondary"
            title={practice.label}
            onClick={() => track(READER_STUDY_LINK.practice)}
          >
            Practice questions
          </Link>
        )}
        {pyq && (
          <Link href={pyq.href} className="ed-btn" data-weight="secondary" onClick={() => track(READER_STUDY_LINK.pyq)}>
            {pyq.label}
          </Link>
        )}
      </div>
    </div>
  );
}
