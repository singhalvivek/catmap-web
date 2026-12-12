// StartHere — three entry points chosen by situation, set side by side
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
    <section data-section="start_here" className="nk-section">
      <SectionHeading
        title="Where to start"
        note="Nothing below needs an account, and none of it is a trial."
      />

      <div className="nk-ways">
        {ENTRY_POINTS.map((entry) => (
          <Link key={entry.id} href={entry.href} className="nk-way">
            <span className="nk-way__when">{entry.condition}</span>
            <span className="nk-way__action">{entry.action} &rarr;</span>
            <span className="nk-way__detail">{entry.detail}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
