// RevisionNotesFrame — the client shell around server-rendered revision notes: heading, Print notes, and MathJax over the formulas
"use client";

import { useRef, type ReactNode } from "react";
import { useMathJax } from "../../lib/useMathJax";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";

export default function RevisionNotesFrame({
  titleId,
  subtopicId,
  children,
}: {
  titleId: string;
  subtopicId: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // MathJax typesets the whole page once it loads; this covers arriving by client navigation,
  // and the reader rebuilding the notes after a resource is closed.
  useMathJax(ref, subtopicId);

  return (
    <div ref={ref}>
      <div className="nk-rev__head">
        <h3 id={titleId} className="nk-reader__label nk-rev__title">
          Revision notes
        </h3>
        <button
          type="button"
          className="ed-btn nk-rev__print"
          data-weight="quiet"
          onClick={() => {
            trackEvent(ANALYTICS_EVENT.revisionNotesPrinted, { subtopic_id: String(subtopicId) });
            window.print();
          }}
        >
          Print notes
        </button>
      </div>
      {children}
    </div>
  );
}
