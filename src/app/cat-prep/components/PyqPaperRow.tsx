// PyqPaperRow — one past paper on the timetable: its sections (each a link to its own page where the paper has them), size, progress, read it or take it as a timed mock
import Link from "next/link";
import type { PyqPaperSummary } from "@/app/cat-prep/models/pyq";
import {
  PYQ_SECTION_PAGES,
  hasPyqMock,
  hasSectionPages,
  pyqPaperLabel,
  pyqSectionSearchName,
  pyqSectionsOf,
} from "@/constants/pyqPapers";
import { pyqPaperMockPath, pyqPaperPath, pyqSectionPath } from "@/constants/routes";
import PyqSectionBullet from "./PyqSectionBullet";

export default function PyqPaperRow({
  paper,
  solved = 0,
  id,
}: {
  paper: PyqPaperSummary;
  /** Questions already answered in this paper, from either mode. */
  solved?: number;
  /** The year jump's anchor, where the row stands for its year on its own (one paper a year). */
  id?: string;
}) {
  const browseHref = pyqPaperPath(paper.paperSlug);
  const mockHref = pyqPaperMockPath(paper.paperSlug);
  const label = pyqPaperLabel(paper);
  const sectionLinks = hasSectionPages(paper);

  const sections = pyqSectionsOf(paper).map((name) => ({
    name,
    count: paper.sectionCounts[name] ?? 0,
  })).filter((s) => s.count > 0);
  const total = sections.reduce((n, s) => n + s.count, 0);

  const pct = total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0;
  const isDone = total > 0 && solved >= total;

  return (
    /*
     * The title carries the primary link and stretches over the whole row through its
     * ::after. The timed mock sits above that overlay, which is why it cannot be nested:
     * an anchor inside an anchor is invalid.
     */
    <li id={id} className="nk-board__row nk-pp-row" data-state={isDone ? "correct" : undefined}>
      <h3 className="nk-pp-row__title">
        <Link href={browseHref} className="nk-pp-row__link">
          {label}
        </Link>
      </h3>

      <p className="nk-pp-row__sections">
        {sections.map((s) => {
          const content = (
            <>
              <PyqSectionBullet section={s.name} size="sm" />
              <span className="nk-board__num">{s.count}</span>
            </>
          );
          // Above the row's overlay link, like the mock button, so each reaches its own page.
          return sectionLinks ? (
            <Link
              key={s.name}
              href={pyqSectionPath(paper.paperSlug, PYQ_SECTION_PAGES[s.name].slug)}
              className="nk-pp-row__section nk-pp-row__section-link"
              aria-label={`${pyqSectionSearchName(paper, s.name)}: ${s.count} questions`}
              prefetch={false}
            >
              {content}
            </Link>
          ) : (
            <span key={s.name} className="nk-pp-row__section">
              {content}
            </span>
          );
        })}
      </p>

      <p className="nk-pp-row__size">
        <span className="nk-board__num">{total}</span> questions
        {solved > 0 && (
          <span className="nk-pp-row__progress">
            <span
              className="ed-meter nk-pp-row__meter"
              role="progressbar"
              aria-valuenow={solved}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuetext={`${solved} of ${total} answered`}
              style={{ "--meter-value": pct } as React.CSSProperties}
            >
              <span className="ed-meter__fill" />
            </span>
            <span className="nk-pp-row__solved">
              {isDone ? "Finished" : `${solved} answered`}
            </span>
          </span>
        )}
      </p>

      {hasPyqMock(paper) && (
        <Link
          href={mockHref}
          className="ed-btn nk-pp-row__mock"
          data-weight="secondary"
          aria-label={`Sit ${label} as a timed mock test`}
        >
          Timed mock
        </Link>
      )}
    </li>
  );
}
