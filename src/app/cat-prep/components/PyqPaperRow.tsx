// PyqPaperRow — one past paper on the timetable: its sections, size, progress, read it or take it as a timed mock
import Link from "next/link";
import type { PyqPaperSummary } from "@/app/cat-prep/models/pyq";
import { pyqPaperLabel } from "@/constants/pyqPapers";
import LineBullet from "@/app/components/LineBullet";
import { PYQ_SECTION_ORDER, PYQ_SECTION_SUBJECT_ID } from "../pyq/pyqSections";

export default function PyqPaperRow({
  paper,
  solved = 0,
}: {
  paper: PyqPaperSummary;
  /** Questions already answered in this paper, from either mode. */
  solved?: number;
}) {
  const browseHref = `/cat-prep/pyq/${paper.paperSlug}`;
  const mockHref = `/cat-prep/pyq/${paper.paperSlug}/mock`;
  const label = pyqPaperLabel(paper);

  const sections = PYQ_SECTION_ORDER.map((name) => ({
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
    <li className="nk-board__row nk-pp-row" data-state={isDone ? "correct" : undefined}>
      <h3 className="nk-pp-row__title">
        <Link href={browseHref} className="nk-pp-row__link">
          {label}
        </Link>
      </h3>

      <p className="nk-pp-row__sections">
        {sections.map((s) => (
          <span key={s.name} className="nk-pp-row__section">
            <LineBullet subjectId={PYQ_SECTION_SUBJECT_ID[s.name]} size="sm" />
            <span className="nk-board__num">{s.count}</span>
          </span>
        ))}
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

      <Link
        href={mockHref}
        className="ed-btn nk-pp-row__mock"
        data-weight="secondary"
        aria-label={`Sit ${label} as a timed mock test`}
      >
        Timed mock
      </Link>
    </li>
  );
}
