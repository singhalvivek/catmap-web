// NodeHeader — lesson reader header: the section's line bullet and topic, the subtopic, and close
"use client";

import { Node } from "../../models/node";
import LineBullet from "@/app/components/LineBullet";

export default function NodeHeader({
  selected,
  topicTitle,
  sectionId,
  onClose,
}: {
  selected: Node;
  /** The parent topic's title for a subtopic; null for a topic. */
  topicTitle: string | null;
  sectionId: number | null;
  onClose: () => void;
}) {
  return (
    <div className="nk-reader__head">
      <div className="nk-reader__where">
        {sectionId != null && <LineBullet subjectId={sectionId} size="sm" />}
        <span>{topicTitle ?? "Topic"}</span>
      </div>
      <h2 className="nk-reader__title">{selected.title}</h2>
      <button type="button" onClick={onClose} aria-label="Close panel" className="nk-reader__close">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
