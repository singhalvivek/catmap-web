// SolveLayout — the RC and DILR frame: material on the left, its questions on the right, tabs between them on phones
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

type Panel = "material" | "questions";

export default function SolveLayout({
  materialLabel,
  material,
  questions,
  prev,
  next,
}: {
  /** "Passage" or "The set": what the left column holds, as its tab is named. */
  materialLabel: string;
  material: ReactNode;
  questions: ReactNode;
  prev?: { href: string; label: string };
  next?: { href: string; label: string };
}) {
  const [panel, setPanel] = useState<Panel>("material");

  return (
    <div className="np-solve">
      {/*
        Pinned under the masthead on phones. This was an ordinary block at the top of the page,
        so the loop was: read down a six-paragraph passage, scroll all the way back up to reach
        the switch, change panel, answer, scroll up again.
      */}
      <div className="solve-tabs md:hidden" role="tablist" aria-label={`${materialLabel} or questions`}>
        {(["material", "questions"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`solve-tab-${tab}`}
            aria-selected={panel === tab}
            aria-controls={`solve-panel-${tab}`}
            className="solve-tabs__tab"
            onClick={() => setPanel(tab)}
          >
            {tab === "material" ? materialLabel : "Questions"}
          </button>
        ))}
      </div>

      {/* One DOM tree for both widths; on phones CSS hides the panel that is not chosen. */}
      <div className="np-solve__grid">
        <div
          id="solve-panel-material"
          role="tabpanel"
          aria-labelledby="solve-tab-material"
          className={`np-solve__material${panel === "questions" ? " hidden md:block" : ""}`}
        >
          {material}
        </div>
        <div
          id="solve-panel-questions"
          role="tabpanel"
          aria-labelledby="solve-tab-questions"
          className={`np-solve__questions${panel === "material" ? " hidden md:block" : ""}`}
        >
          {questions}
        </div>
      </div>

      {(prev || next) && (
        <nav className="np-pager" aria-label="Previous and next">
          {prev ? (
            <Link href={prev.href} className="ed-btn" data-weight="secondary">
              ← {prev.label}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={next.href} className="ed-btn" data-weight="secondary">
              {next.label} →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
