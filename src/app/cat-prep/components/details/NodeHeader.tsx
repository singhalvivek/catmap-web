// NodeHeader — lesson reader header: the section's line bullet, topic and place in it, the subtopic, and close
"use client";

import { Node } from "../../models/node";
import LineBullet from "@/app/components/LineBullet";

export default function NodeHeader({
  selected,
  topicTitle,
  sectionId,
  position = null,
  closeLabel,
  closeAsText = false,
  onClose,
}: {
  selected: Node;
  /** The parent topic's title for a subtopic; null for a topic. */
  topicTitle: string | null;
  sectionId: number | null;
  /** Where the subtopic sits in its topic, e.g. "subtopic 2 of 8". */
  position?: string | null;
  /** "Close panel" for the sheet; "Back to the map" where the reader is the page. */
  closeLabel: string;
  /** Where the reader is the page, an X alone does not say it leads back to the map: show the words. */
  closeAsText?: boolean;
  onClose: () => void;
}) {
  return (
    <div className="nk-reader__head">
      <div className="nk-reader__where">
        {sectionId != null && <LineBullet subjectId={sectionId} size="sm" />}
        <span>{topicTitle ?? "Topic"}</span>
        {position && <span className="nk-reader__position">· {position}</span>}
      </div>
      <h2 className="nk-reader__title">{selected.title}</h2>
      {closeAsText ? (
        <button type="button" onClick={onClose} className="nk-reader__close" data-variant="text">
          ← {closeLabel}
        </button>
      ) : (
        <button type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className="nk-reader__close">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
