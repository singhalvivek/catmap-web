// PyqPrintButton — "Download as PDF" on a paper's print view: opens the browser's print dialog, where "Save as PDF" makes the file, and counts each print
"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT, PRINT_METHOD } from "@/constants/analyticsEvents";

export default function PyqPrintButton({ paperSlug }: { paperSlug: string }) {
  const fromButton = useRef(false);

  // beforeprint fires once per print, from the button or the browser's own print alike, so it is
  // the one place a print is counted and the button cannot count twice (as in RevisionNotesFrame).
  useEffect(() => {
    const onBeforePrint = () => {
      trackEvent(ANALYTICS_EVENT.pyqPaperPrinted, {
        paper_slug: paperSlug,
        method: fromButton.current ? PRINT_METHOD.button : PRINT_METHOD.browser,
      });
    };
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, [paperSlug]);

  return (
    <div className="nk-print__action">
      <button
        type="button"
        className="ed-btn"
        data-weight="primary"
        onClick={() => {
          // print() blocks until the dialog closes, and beforeprint fires inside it.
          fromButton.current = true;
          window.print();
          fromButton.current = false;
        }}
      >
        Download as PDF
      </button>
      <p className="nk-print__hint">
        In the print dialog, choose <strong>Save as PDF</strong> as the destination.
      </p>
    </div>
  );
}
