// MockSectionTabs — the section switcher of a mock on one clock (XAT): every section stays open, each showing how many of its questions are answered
"use client";

import type { TestSection } from "@/app/cat-prep/models/dailyChallenge";
import { SECTION_HEADER_HEIGHT } from "@/app/cat-prep/daily-dose/challenge/components/SectionHeader";

/** Fixed, so the sticky palette beside the question can sit below the header and these tabs. */
export const SECTION_TABS_HEIGHT = 48;

type Props = {
  sections: TestSection[];
  currentIndex: number;
  responses: Record<string, number | null>;
  onSelect: (idx: number) => void;
};

export default function MockSectionTabs({ sections, currentIndex, responses, onSelect }: Props) {
  return (
    <nav
      aria-label="Sections"
      style={{
        height: SECTION_TABS_HEIGHT,
        background: "var(--paper-sunk)",
        borderBottom: "1.5px solid var(--rule-firm)",
        position: "sticky",
        top: SECTION_HEADER_HEIGHT,
        zIndex: 30,
      }}
    >
      <div
        className="flex items-center"
        style={{ maxWidth: 960, height: "100%", margin: "0 auto", padding: "0 16px", gap: 8, overflowX: "auto", scrollbarWidth: "none" }}
      >
        {sections.map((s, idx) => {
          const isCurrent = idx === currentIndex;
          const answered = s.questions.filter((q) => responses[q.questionId] != null).length;
          return (
            <button
              key={s.name}
              type="button"
              onClick={() => onSelect(idx)}
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`${s.name}, ${answered} of ${s.questions.length} answered`}
              style={{
                padding: "6px 14px",
                background: isCurrent ? "var(--ink)" : "var(--paper)",
                color: isCurrent ? "var(--paper)" : "var(--ink)",
                border: `1.5px solid ${isCurrent ? "var(--ink)" : "var(--rule-firm)"}`,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {s.name}
              <span style={{ fontWeight: 500, opacity: 0.75, marginLeft: 8 }}>
                {answered}/{s.questions.length}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
