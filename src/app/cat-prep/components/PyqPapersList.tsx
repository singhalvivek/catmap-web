// PyqPapersList — past papers grouped by exam year, newest first, with a jump bar and the old-pattern years behind a button
import Link from "next/link";
import type { PyqPaperSummary } from "@/app/cat-prep/models/pyq";
import { OLD_PATTERN_LAST_YEAR } from "@/constants/pyqPapers";
import { DAILY_CHALLENGE_SECONDS } from "@/constants/dailyChallenge";
import { DAILY_CHALLENGE_PATH } from "@/constants/routes";
import PyqPaperRow from "./PyqPaperRow";
import OpenDetailsForHash from "./OpenDetailsForHash";

const OLD_ANCHOR = "older-papers";
const OLD_LIST_ID = "older-papers-list";

const questionCount = (p: PyqPaperSummary) =>
  Object.values(p.sectionCounts).reduce((n, c) => n + (c ?? 0), 0);

// The old papers stay here in full; the note says why a day's slice of them makes better practice than a sitting.
function OldPapersNote({ papers }: { papers: PyqPaperSummary[] }) {
  const years = papers.map((p) => p.examYear);
  const counts = papers.map(questionCount).filter((n) => n > 0);
  const range = counts.length ? `${Math.min(...counts)} to ${Math.max(...counts)} questions` : "more questions";
  return (
    <>
      <h3 id={OLD_ANCHOR} className="pyq-old__title display">
        Older papers, {Math.min(...years)}–{Math.max(...years)}
      </h3>
      <p className="ed-notice pyq-old__note">
        <span>
          These follow the old exam pattern: {range} a paper, five options in some years, and question types CAT no
          longer asks. Their best questions now come to you as the{" "}
          <Link href={DAILY_CHALLENGE_PATH}>Daily Challenge</Link>: each day an RC passage or a few verbal-ability
          questions, a DILR set, or a set of quant questions, in {DAILY_CHALLENGE_SECONDS / 60} minutes. You can
          still read and attempt every paper below.
        </span>
      </p>
    </>
  );
}

function YearGroup({ year, papers, solvedByPaper, heading: Heading }: {
  year: number;
  papers: PyqPaperSummary[];
  solvedByPaper: Record<string, number>;
  heading: "h3" | "h4";
}) {
  return (
    <section className="pyq-group">
      <Heading id={`year-${year}`} className="pyq-group__year display">
        {year}
      </Heading>
      <div>
        {papers.map((p) => (
          <PyqPaperRow key={p.paperSlug} paper={p} solved={solvedByPaper[p.paperSlug] ?? 0} />
        ))}
      </div>
    </section>
  );
}

export default function PyqPapersList({
  papers,
  solvedByPaper = {},
}: {
  papers: PyqPaperSummary[];
  /** Questions answered per paper slug. */
  solvedByPaper?: Record<string, number>;
}) {
  const byYear = new Map<number, PyqPaperSummary[]>();
  for (const p of papers) {
    const group = byYear.get(p.examYear);
    if (group) group.push(p);
    else byYear.set(p.examYear, [p]);
  }
  for (const group of byYear.values()) {
    group.sort((a, b) => (a.examSlot ?? 0) - (b.examSlot ?? 0));
  }
  const years = [...byYear.keys()].sort((a, b) => b - a);
  const currentYears = years.filter((y) => y > OLD_PATTERN_LAST_YEAR);
  const oldYears = years.filter((y) => y <= OLD_PATTERN_LAST_YEAR);
  const oldPapers = oldYears.flatMap((y) => byYear.get(y)!);

  if (years.length === 0) {
    return (
      <p className="ed-empty">
        No past papers are available right now. This is a problem on our side, not yours —
        please try again shortly.
      </p>
    );
  }

  return (
    <div>
      {/*
        Thirty-nine papers run to six thousand pixels. A reader who wants 2019 had to scroll
        past every year above it, because the only structure on the page was the order.
        The old years are reached through the note first, so a jump there reads it.
      */}
      <nav className="pyq-years" aria-label="Jump to an exam year">
        <span className="pyq-years__label">Jump to</span>
        <ul className="pyq-years__list">
          {currentYears.map((year) => (
            <li key={year}>
              <a href={`#year-${year}`} className="pyq-years__link">
                {year}
              </a>
            </li>
          ))}
          {oldYears.length > 0 && (
            <li>
              <a href={`#${OLD_ANCHOR}`} className="pyq-years__link">
                Older ({Math.min(...oldYears)}–{Math.max(...oldYears)})
              </a>
            </li>
          )}
        </ul>
      </nav>

      {currentYears.map((year) => (
        <YearGroup key={year} year={year} papers={byYear.get(year)!} solvedByPaper={solvedByPaper} heading="h3" />
      ))}

      {oldYears.length > 0 && (
        <section className="pyq-old" aria-labelledby={OLD_ANCHOR}>
          <OldPapersNote papers={oldPapers} />
          {/*
            Closed until asked for: the daily challenge is the better way into these. A <details> keeps the papers in
            the HTML for search engines and needs no script to toggle; OpenDetailsForHash opens it for a link to a year
            inside, which not every browser does on its own.
          */}
          <details id={OLD_LIST_ID} className="pyq-old__more">
            <summary className="ed-btn pyq-old__toggle" data-weight="secondary">
              <span className="pyq-old__show">Show the {oldPapers.length} older papers</span>
              <span className="pyq-old__hide">Hide the older papers</span>
            </summary>
            {oldYears.map((year) => (
              <YearGroup key={year} year={year} papers={byYear.get(year)!} solvedByPaper={solvedByPaper} heading="h4" />
            ))}
          </details>
          <OpenDetailsForHash detailsId={OLD_LIST_ID} />
        </section>
      )}
    </div>
  );
}
