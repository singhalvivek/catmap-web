// SubtopicChip — one branch of the syllabus tree: a subtopic, its lessons and its status
"use client";

import { Node } from "../models/node";
import { ProgressStatus } from "../models/progress";
// Status is a data attribute, not inline colours or hover state: 61 of these render on the Learn
// surface at once, and CSS does the :hover for free.
import { STATUS_STATE, STATUS_WORD } from "../lib/progressStatusCopy";
import { syllabusNodeHref } from "../lib/nodeMetadata";
import { isPlainClick } from "../lib/plainClick";

export default function SubtopicChip({
  node,
  isSelected,
  onClick,
  progress,
  index = 0,
  lessonCount = 0,
  isLast = false,
}: {
  node: Node;
  isSelected: boolean;
  onClick: (node: Node) => void;
  progress: Record<number, ProgressStatus>;
  /** Position within its topic, used only to stagger the open animation. */
  index?: number;
  /** Openable lesson links for this subtopic. */
  lessonCount?: number;
  /** Last branch of its topic — draws an end connector instead of a tee. */
  isLast?: boolean;
}) {
  const status = progress[node.id] ?? ProgressStatus.NOT_STARTED;

  return (
    // A link, so crawlers can follow the map from /cat-prep to every subtopic page; a plain click opens
    // the reader in place, a modified click opens the page in a new tab.
    <a
      href={syllabusNodeHref(node.id)}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onClick(node);
      }}
      className="ed-chip tree-branch"
      data-state={STATUS_STATE[status]}
      data-selected={isSelected}
      data-last={isLast}
      style={{ "--chip-index": index } as React.CSSProperties}
      // Status and lesson count were conveyed by a dot and nothing respectively. Both now
      // reach a screen reader as words.
      aria-label={`${node.title}, ${STATUS_WORD[status]}, ${
        lessonCount > 0 ? `${lessonCount} lessons` : "no lessons yet"
      }`}
    >
      <span className="tree-branch__label">{node.title}</span>
      <span className="tree-branch__lessons" aria-hidden="true">
        {lessonCount > 0 ? `${lessonCount} lesson${lessonCount === 1 ? "" : "s"}` : "—"}
      </span>
      <span className="tree-branch__status" aria-hidden="true">
        {status === ProgressStatus.NOT_STARTED ? "" : STATUS_WORD[status]}
      </span>
    </a>
  );
}
