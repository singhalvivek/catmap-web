// NextUp — Learn's first-step prompt and the Daily Dose link, in one strip above the route
import Link from "next/link";
import type { Node } from "../models/node";

export default function NextUp({
  firstSubtopic,
  onOpen,
}: {
  /** The roadmap's first subtopic while the reader has ticked nothing, else null. */
  firstSubtopic: Node | null;
  onOpen: (node: Node) => void;
}) {
  return (
    <section className="nk-next" aria-label="Next up" data-count={firstSubtopic ? 2 : 1}>
      {/*
        First-run guidance. It disappears the moment the reader has ticked anything, so it
        never nags a returning user.
      */}
      {firstSubtopic && (
        <div className="nk-next__item">
          <span className="nk-next__label">New here</span>
          <button type="button" className="nk-next__action" onClick={() => onOpen(firstSubtopic)}>
            Start with {firstSubtopic.title}
          </button>
          <span className="nk-next__hint">
            The syllabus is ordered, so top to bottom is a reasonable plan. No account needed
            to read
          </span>
        </div>
      )}
      <div className="nk-next__item">
        <span className="nk-next__label">Daily Dose</span>
        <Link href="/cat-prep/daily-dose" className="nk-next__action">
          Today&apos;s timed set
        </Link>
        <span className="nk-next__hint">A few timed questions to keep pacing warm</span>
      </div>
    </section>
  );
}
