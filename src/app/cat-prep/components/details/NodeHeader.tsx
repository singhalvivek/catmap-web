// NodeHeader — lesson reader header: the section's line bullet, topic and place in it, the subtopic as the page's h1, and the way back
"use client";

import { Node } from "../../models/node";
import LineBullet from "@/app/components/LineBullet";

export default function NodeHeader({
  selected,
  topicTitle,
  sectionId,
  position = null,
  onClose,
}: {
  selected: Node;
  /** The parent topic's title for a subtopic; null for a topic. */
  topicTitle: string | null;
  sectionId: number | null;
  /** Where the subtopic sits in its topic, e.g. "subtopic 2 of 8". */
  position?: string | null;
  onClose: () => void;
}) {
  return (
    <div className="nk-reader__head">
      <div className="nk-reader__where">
        {sectionId != null && <LineBullet subjectId={sectionId} size="sm" />}
        <span>{topicTitle ?? "Topic"}</span>
        {position && <span className="nk-reader__position">{position}</span>}
        {/* Where the reader is the page (desktop), the way back is words in this row; CSS shows it
            there and the X on the sheet, so the server HTML is right at both widths and nothing shifts. */}
        <button type="button" onClick={onClose} className="nk-reader__back">
          ← Back to the map
        </button>
      </div>
      {/* The page's one h1 while a node is open (the hero's heading steps down to a <p>). */}
      <h1 className="nk-reader__title">{selected.title}</h1>
      <button type="button" onClick={onClose} aria-label="Close panel" title="Close panel" className="nk-reader__close">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
