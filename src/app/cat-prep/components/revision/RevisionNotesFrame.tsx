// RevisionNotesFrame — the client shell around revision notes: heading, Print notes, print counting, and landing on a #rule- link
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useHashTargetInView } from "../../lib/useHashTargetInView";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT, PRINT_METHOD } from "@/constants/analyticsEvents";
import { RULE_ANCHOR_PREFIX } from "@/constants/revision";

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
  const fromButton = useRef(false);
  useHashTargetInView(ref, RULE_ANCHOR_PREFIX);

  // beforeprint fires once per print, from the button or the browser's own print alike, so it is
  // the one place a print is counted and the button cannot count twice.
  useEffect(() => {
    const onBeforePrint = () => {
      trackEvent(ANALYTICS_EVENT.revisionNotesPrinted, {
        subtopic_id: String(subtopicId),
        method: fromButton.current ? PRINT_METHOD.button : PRINT_METHOD.browser,
      });
    };
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, [subtopicId]);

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
            // print() blocks until the dialog closes, and beforeprint fires inside it.
            fromButton.current = true;
            window.print();
            fromButton.current = false;
          }}
        >
          Print notes
        </button>
      </div>
      {children}
    </div>
  );
}
