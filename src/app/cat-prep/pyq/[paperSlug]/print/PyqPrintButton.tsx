// PyqPrintButton — "Download as PDF" on a paper's print view: opens the browser's print dialog, where "Save as PDF" makes the file
"use client";

export default function PyqPrintButton() {
  return (
    <div className="nk-print__action">
      <button type="button" className="ed-btn" data-weight="primary" onClick={() => window.print()}>
        Download as PDF
      </button>
      <p className="nk-print__hint">
        In the print dialog, choose <strong>Save as PDF</strong> as the destination.
      </p>
    </div>
  );
}
