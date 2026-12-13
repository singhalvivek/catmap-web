// StartHere — three entry points set out like a journey planner: where you are, what to take
import Link from "next/link";
import { HOME_COUNTS } from "@/app/lib/homeCounts";

/**
 * Keyed on what the reader already knows about themselves, which is the question a cold
 * visitor can actually answer. The old "01 Open / 02 Follow / 03 Track" described the
 * software's flow instead, which tells a stranger nothing about where to click.
 */
const ENTRY_POINTS = [
  {
    id: "beginner",
    condition: "You have not started yet",
    action: "Read how to prepare",
    href: "/cat-prep/how-to-prepare",
    detail:
      "What percentile the schools you want actually ask for, whether coaching is worth it in your case, and a plan laid out month by month.",
  },
  {
    id: "diagnostic",
    condition: "You want to know where you stand",
    action: "Sit a recent paper",
    href: "/cat-prep/pyq",
    detail: `Take one of the ${HOME_COUNTS.pyqPapers} official papers under exam timing, then read every solution. It is the fastest honest answer about your level.`,
  },
  {
    id: "topic",
    condition: "You already know your weak topic",
    action: "Go to that topic",
    href: "/cat-prep",
    detail:
      "Open the syllabus, find it on its line, watch the lessons attached to it, then work the chapter's questions.",
  },
];

export default function StartHere() {
  return (
    <section data-section="start_here" className="nk-section nk-wrap nk-plan">
      <h2 className="display nk-h2">Where to start</h2>

      <ol className="nk-plan__rows">
        {ENTRY_POINTS.map((entry) => (
          <li key={entry.id} className="nk-plan__row">
            <p className="nk-plan__from">
              <span className="nk-plan__label">From</span>
              {entry.condition}
            </p>
            <div className="nk-plan__to">
              <span className="nk-plan__label">Take</span>
              <Link href={entry.href} className="nk-plan__action">
                {entry.action}
                <span aria-hidden="true"> &rarr;</span>
              </Link>
              <p className="nk-plan__detail">{entry.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
