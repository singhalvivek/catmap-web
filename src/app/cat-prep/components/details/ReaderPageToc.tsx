// ReaderPageToc — on wide screens, the open subtopic's own sections beside the page: lessons, revision notes, overview, related topics
"use client";

import { useEffect, useState } from "react";
import { LESSONS_ANCHOR, REVISION_NOTES_ANCHOR } from "@/constants/revision";
import { ANCHOR_TITLE_ID, RELATED_TOPICS_ID } from "@/constants/pageAnchors";

const SECTIONS = [
  { id: LESSONS_ANCHOR, label: "Lessons" },
  { id: REVISION_NOTES_ANCHOR, label: "Revision notes" },
  { id: ANCHOR_TITLE_ID, label: "At a glance and FAQ" },
  { id: RELATED_TOPICS_ID, label: "Related topics" },
];

/** Remounted per subtopic (keyed by its id), so it lists only the sections that subtopic's page has. */
export default function ReaderPageToc() {
  const [present, setPresent] = useState<typeof SECTIONS>([]);
  useEffect(() => {
    // The notes load after the reader for subtopics other than the landing one: look again as the page
    // fills in, for a few seconds, then stop watching.
    const find = () => setPresent(SECTIONS.filter((s) => document.getElementById(s.id)));
    find();
    const page = document.querySelector("main") ?? document.body;
    const observer = new MutationObserver(find);
    observer.observe(page, { childList: true, subtree: true });
    const stop = window.setTimeout(() => observer.disconnect(), 8000);
    return () => {
      observer.disconnect();
      window.clearTimeout(stop);
    };
  }, []);

  if (present.length === 0) return null;
  return (
    <nav className="nk-pagetoc" aria-label="On this page">
      <p className="nk-pagetoc__label">On this page</p>
      <ul>
        {present.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`}>{s.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
