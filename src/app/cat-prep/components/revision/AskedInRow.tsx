// AskedInRow — the past-paper questions a revision rule came up in, as chips linking to each question; the rest fold behind "+N more"
"use client";

import { useState } from "react";
import Link from "next/link";
import type { RuleAskedIn } from "../../models/revision";
import {
  askedInDescription,
  askedInHref,
  askedInLabel,
  ruleAnchorId,
  splitVisible,
} from "../../lib/revisionPresentation";
import { ASKED_IN_VISIBLE_CHIPS, REVISION_FIRST_YEAR, REVISION_LAST_YEAR } from "@/constants/revision";

export default function AskedInRow({ ruleId, asked }: { ruleId: string; asked: RuleAskedIn[] }) {
  const [expanded, setExpanded] = useState(false);
  // Built from the rule id, not useId: the reader's ancestors differ between the server pass
  // and hydration, so useId values did not match.
  const listId = `${ruleAnchorId(ruleId)}-asked`;

  if (asked.length === 0) {
    return (
      <p className="nk-rev__asked nk-rev__asked--none">
        Not asked in CAT {REVISION_FIRST_YEAR}–{REVISION_LAST_YEAR}
      </p>
    );
  }

  const { shown, folded } = splitVisible(asked, ASKED_IN_VISIBLE_CHIPS);
  // Folded chips stay in the markup, hidden, so the printed sheet can show every one of them.
  const chips = [...shown.map((a) => ({ a, hidden: false })), ...folded.map((a) => ({ a, hidden: !expanded }))];
  return (
    <div className="nk-rev__asked">
      <span className="nk-rev__asked-label">Asked in</span>
      <ul id={listId} className="nk-rev__chips">
        {chips.map(({ a, hidden }) => (
          <li key={askedInHref(a)} hidden={hidden}>
            {/* Paper pages are large, so a row of chips must not prefetch them all on sight. */}
            <Link href={askedInHref(a)} prefetch={false} className="nk-rev__chip" title={askedInDescription(a)}>
              {askedInLabel(a)}
            </Link>
          </li>
        ))}
      </ul>
      {folded.length > 0 && (
        <button
          type="button"
          className="nk-rev__more-toggle"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? "Show fewer" : `+${folded.length} more`}
        </button>
      )}
    </div>
  );
}
