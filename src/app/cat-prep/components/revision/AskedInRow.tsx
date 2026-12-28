// AskedInRow — the past-paper questions a revision rule came up in, as chips linking to each question
import Link from "next/link";
import type { RuleAskedIn } from "../../models/revision";
import {
  askedInDescription,
  askedInHref,
  askedInLabel,
  splitVisible,
} from "../../lib/revisionPresentation";
import { ASKED_IN_VISIBLE_CHIPS, REVISION_FIRST_YEAR, REVISION_LAST_YEAR } from "@/constants/revision";

// Paper pages are large, so a row of chips must not prefetch them all on sight.
function Chips({ asked }: { asked: RuleAskedIn[] }) {
  return (
    <ul className="nk-rev__chips">
      {asked.map((a) => (
        <li key={askedInHref(a)}>
          <Link href={askedInHref(a)} prefetch={false} className="nk-rev__chip" title={askedInDescription(a)}>
            {askedInLabel(a)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function AskedInRow({ asked }: { asked: RuleAskedIn[] }) {
  if (asked.length === 0) {
    return (
      <p className="nk-rev__asked nk-rev__asked--none">
        Not asked in CAT {REVISION_FIRST_YEAR}–{REVISION_LAST_YEAR}
      </p>
    );
  }

  const { shown, folded } = splitVisible(asked, ASKED_IN_VISIBLE_CHIPS);
  return (
    <div className="nk-rev__asked">
      <span className="nk-rev__asked-label">Asked in</span>
      <Chips asked={shown} />
      {folded.length > 0 && (
        <details className="nk-rev__more">
          <summary className="nk-rev__more-toggle">+{folded.length} more</summary>
          <Chips asked={folded} />
        </details>
      )}
    </div>
  );
}
