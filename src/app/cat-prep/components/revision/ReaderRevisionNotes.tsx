// ReaderRevisionNotes — the lesson reader's revision notes: the page's own subtopic from the server, any other opened subtopic fetched
"use client";

import type { SubtopicRevisionView } from "../../models/revision";
import { useRevisionNotes } from "../../lib/useRevisionNotes";
import RevisionNotesView from "./RevisionNotesView";

export default function ReaderRevisionNotes({
  subtopicId,
  subtopicTitle,
  topicTitle,
  initial,
}: {
  subtopicId: number;
  subtopicTitle: string;
  topicTitle: string;
  /** The server-rendered notes, when this is the subtopic the page was opened on. */
  initial: SubtopicRevisionView | undefined;
}) {
  const state = useRevisionNotes(subtopicId, initial);

  if (state.status === "loading") {
    return (
      <p className="nk-reader__section nk-rev__loading" role="status">
        Loading revision notes…
      </p>
    );
  }
  if (state.status === "none") return null;
  return <RevisionNotesView notes={state.notes} subtopicTitle={subtopicTitle} topicTitle={topicTitle} />;
}
