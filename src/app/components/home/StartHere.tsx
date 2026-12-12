// StartHere — three entry points chosen by situation, not three abstract steps
import Link from "next/link";
import { HOME_COUNTS } from "@/app/lib/homeCounts";
import SectionHeading from "./SectionHeading";

/**
 * Keyed on what the reader already knows about themselves, which is the question a cold
 * visitor can actually answer. The old "01 Open / 02 Follow / 03 Track" described the
 * software's flow instead, which tells a stranger nothing about where to click.
 */
const ENTRY_POINTS = [
  {
    id: "beginner",
    condition: "If you have not started yet",
    action: "Read how to prepare",
    href: "/cat-prep/how-to-prepare",
    detail:
      "What percentile the schools you want actually ask for, whether coaching is worth it in your case, and a plan laid out month by month.",
  },
  {
    id: "diagnostic",
    condition: "If you want to know where you stand",
    action: "Sit a recent paper",
    href: "/cat-prep/pyq",
    detail: `Take one of the ${HOME_COUNTS.pyqPapers} official papers under exam timing, then read every solution. It is the fastest honest answer about your level.`,
  },
  {
    id: "topic",
    condition: "If you already know your weak topic",
    action: "Go to that topic",
    href: "/cat-prep",
    detail:
      "Open the syllabus, find it in the tree, watch the lessons attached to it, then work the chapter's questions.",
  },
];

export default function StartHere() {
  return (
    <section data-section="start_here" style={{ padding: "clamp(36px, 4.4vw, 56px) 0" }}>
      <SectionHeading
        eyebrow="Three ways in"
        title="Where to start"
        note="Nothing below needs an account, and none of it is a trial."
      />

      {/* Three columns, not a second rule list: directly under "What is inside" the same
          row shape made the two sections read as one long list (U006). */}
      <div className="ed-entry-grid" style={{ marginTop: 32 }}>
        {ENTRY_POINTS.map((entry) => (
          <Link key={entry.id} href={entry.href} className="ed-entry">
            <span className="ed-entry__condition">{entry.condition}</span>
            <span className="display ed-entry__action">
              {entry.action}
              <span className="ed-arrow" aria-hidden="true" style={{ fontSize: 18 }}>
                &rarr;
              </span>
            </span>
            <span className="ed-entry__detail">{entry.detail}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
