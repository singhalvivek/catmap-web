// useRevisionNotes — one subtopic's revision notes for the lesson reader: given by the server, or fetched once from the prerendered JSON route
"use client";

import { useEffect, useState } from "react";
import type { SubtopicRevisionView } from "../models/revision";
import { revisionNotesApiPath } from "@/constants/routes";

export type RevisionNotesState =
  | { status: "loading" }
  | { status: "ready"; notes: SubtopicRevisionView }
  | { status: "none" };

// Per page load: reopening a subtopic reuses its notes. A failed fetch is dropped so the next open retries.
const cache = new Map<number, Promise<SubtopicRevisionView | null>>();

function fetchNotes(subtopicId: number): Promise<SubtopicRevisionView | null> {
  const cached = cache.get(subtopicId);
  if (cached) return cached;
  const request = fetch(revisionNotesApiPath(subtopicId))
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<SubtopicRevisionView>;
    })
    .catch((error: unknown) => {
      console.error(`[revision] notes for subtopic ${subtopicId} did not load`, error);
      cache.delete(subtopicId);
      return null;
    });
  cache.set(subtopicId, request);
  return request;
}

/** `subtopicId` null (a topic is open, which has no notes) asks for nothing and reports none. */
export function useRevisionNotes(
  subtopicId: number | null,
  initial: SubtopicRevisionView | undefined
): RevisionNotesState {
  const [fetched, setFetched] = useState<{ id: number; notes: SubtopicRevisionView | null } | null>(null);

  useEffect(() => {
    if (initial || subtopicId === null) return;
    let current = true;
    void fetchNotes(subtopicId).then((notes) => {
      if (current) setFetched({ id: subtopicId, notes });
    });
    return () => {
      current = false;
    };
  }, [subtopicId, initial]);

  if (initial) return { status: "ready", notes: initial };
  if (subtopicId === null) return { status: "none" };
  if (fetched?.id !== subtopicId) return { status: "loading" };
  return fetched.notes ? { status: "ready", notes: fetched.notes } : { status: "none" };
}
