// ResourceList — the subtopic's lessons as a numbered list, one thumbnail size, opened in the reader; short notes first, framing-blocked articles in a new tab
"use client";

import { useState } from "react";
import Image from "next/image";
import type { Resource } from "../../models/resource";
import { getYouTubeThumbnail } from "../../lib/youtubeUtils";
import { LESSONS_ANCHOR, REVISION_FIRST_YEAR, REVISION_LAST_YEAR } from "@/constants/revision";

const KIND_LABEL: Record<Resource["type"], string> = {
  VIDEO: "Video",
  ARTICLE: "Article",
  SERIES: "Series",
};

function ResourceThumbnail({ resource }: { resource: Resource }) {
  const [imgError, setImgError] = useState(false);
  const isVideo = resource.type === "VIDEO" || resource.type === "SERIES";
  const ytThumbnail = isVideo && !imgError ? getYouTubeThumbnail(resource.link) : null;

  return (
    <span className="nk-lesson__thumb" aria-hidden="true">
      {ytThumbnail ? (
        <Image
          src={ytThumbnail}
          alt=""
          fill
          sizes="96px"
          style={{ objectFit: "cover" }}
          onError={() => setImgError(true)}
        />
      ) : (
        <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
          {isVideo ? (
            <path d="M7 5.5v9l7-4.5-7-4.5z" fill="currentColor" />
          ) : (
            <path
              d="M6 3.5h5.5L15 7v9.5H6v-13zM11 3.5V7h4M8.5 10.5h4M8.5 13h4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          )}
        </svg>
      )}
    </span>
  );
}

export type ShortNotesLesson = {
  title: string;
  /** Null while the notes load. */
  stats: { rules: number; questions: number } | null;
};

/** A miniature of the notes sheet: the subject's colour, the subtopic, and what is inside. */
function NotesThumbnail({ notes }: { notes: ShortNotesLesson }) {
  return (
    <span className="nk-lesson__thumb nk-lesson__thumb--notes" aria-hidden="true">
      <span className="nk-notes-thumb__kicker">Short notes</span>
      <span className="nk-notes-thumb__title">{notes.title}</span>
      <span className="nk-notes-thumb__stats">
        {notes.stats ? `${notes.stats.rules} rules · ${notes.stats.questions} PYQs` : " "}
      </span>
    </span>
  );
}

function siteName(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "the site";
  }
}

function LessonText({ title, meta }: { title: string; meta: string }) {
  return (
    <span className="nk-lesson__text">
      <span className="nk-lesson__title">{title}</span>
      <span className="nk-lesson__meta">{meta}</span>
    </span>
  );
}

export default function ResourceList({
  originalResources,
  onOpen,
  shortNotes = null,
  onOpenShortNotes,
}: {
  originalResources: Resource[];
  onOpen: (resource: Resource) => void;
  /** The subtopic's revision notes, when it has them: they lead the list as its first lesson. */
  shortNotes?: ShortNotesLesson | null;
  onOpenShortNotes?: () => void;
}) {
  const hasNotes = shortNotes !== null && onOpenShortNotes !== undefined;
  const offset = hasNotes ? 1 : 0;
  const total = originalResources.length + offset;

  return (
    <section className="nk-reader__section" id={LESSONS_ANCHOR}>
      <h3 className="nk-reader__label">
        Lessons
        {total > 0 && <span className="nk-reader__count">{total}</span>}
      </h3>

      {total === 0 ? (
        <p className="nk-reader__empty">No lessons yet. Suggest one below</p>
      ) : (
        <ol className="nk-lessons">
          {hasNotes && (
            <li>
              <button type="button" onClick={onOpenShortNotes} className="nk-lesson">
                <span className="nk-lesson__num">1</span>
                <NotesThumbnail notes={shortNotes} />
                <LessonText
                  title={`${shortNotes.title}: short notes`}
                  meta={`Short notes, from CAT ${REVISION_FIRST_YEAR}–${REVISION_LAST_YEAR}`}
                />
              </button>
            </li>
          )}
          {originalResources.map((r, i) => {
            const num = <span className="nk-lesson__num">{i + 1 + offset}</span>;
            if (r.type === "ARTICLE" && r.embeddable === false) {
              return (
                <li key={r.id}>
                  <a
                    href={r.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onOpen(r)}
                    className="nk-lesson"
                  >
                    {num}
                    <ResourceThumbnail resource={r} />
                    <LessonText title={r.title} meta={`Article, opens on ${siteName(r.link)}`} />
                  </a>
                </li>
              );
            }
            return (
              <li key={r.id}>
                <button type="button" onClick={() => onOpen(r)} className="nk-lesson">
                  {num}
                  <ResourceThumbnail resource={r} />
                  <LessonText
                    title={r.type === "SERIES" ? r.instructor ?? "Video series" : r.title}
                    meta={
                      r.type === "SERIES"
                        ? `${KIND_LABEL.SERIES}, ${r.items?.length ?? 0} videos`
                        : KIND_LABEL[r.type]
                    }
                  />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
