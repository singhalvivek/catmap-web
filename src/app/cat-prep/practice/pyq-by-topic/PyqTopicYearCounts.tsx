// PyqTopicYearCounts — one topic's question count in each offered year and, where a year had several slots, on each slot's paper, every count linking to where those questions are
import Link from "next/link";
import type { PyqExam } from "@/app/cat-prep/models/pyq";
import { pyqTopicPagePath } from "@/constants/routes";
import { pyqPaperSearchName } from "@/constants/pyqPapers";
import { pyqTopicYearAnchor, type PyqTopicPaperSize, type PyqTopicYearPapers } from "@/lib/pyqTopicQuery";

type YearPaper = PyqTopicYearPapers["papers"][number];

export default function PyqTopicYearCounts({
  exam,
  topicSlug,
  name,
  headingId,
  years,
  pages,
}: {
  exam: PyqExam;
  topicSlug: string;
  name: string;
  /** The heading the table is labelled by. */
  headingId: string;
  years: PyqTopicYearPapers[];
  pages: PyqTopicPaperSize[][];
}) {
  const slots = Math.max(...years.map((y) => y.papers.length));
  // XAT sits one paper a year: its total is that paper's count, so it needs no slot columns.
  const slotted = slots > 1;
  const pageOf = new Map(pages.flatMap((page, i) => page.map((p) => [p.paperSlug, i] as const)));

  function paperCount(year: number, paper: YearPaper) {
    const pageIndex = pageOf.get(paper.paperSlug);
    if (pageIndex === undefined) return paper.count;
    return (
      <Link
        href={`${pyqTopicPagePath(topicSlug, pageIndex)}#${pyqTopicYearAnchor(year)}`}
        prefetch={false}
        aria-label={`${paper.count} ${name} questions in ${pyqPaperSearchName({ exam, examYear: year, examSlot: paper.examSlot })}`}
      >
        {paper.count}
      </Link>
    );
  }

  return (
    // Focusable so a keyboard can scroll the table sideways on a phone.
    <div className="np-topic-index__scroll" role="region" aria-labelledby={headingId} tabIndex={0}>
      <table className="np-topic-index__table" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Questions</th>
            {slotted &&
              Array.from({ length: slots }, (_, i) => (
                <th key={i} scope="col">
                  Slot {i + 1}
                </th>
              ))}
          </tr>
        </thead>
        <tbody>
          {years.map(({ year, total, papers }) => (
            <tr key={year}>
              <th scope="row">
                {exam} {year}
              </th>
              <td className="np-topic-index__total" data-state={total === 0 ? "inert" : undefined}>
                {slotted || !papers[0] ? total : paperCount(year, papers[0])}
              </td>
              {slotted &&
                Array.from({ length: slots }, (_, i) => {
                  const paper = papers[i];
                  if (!paper) {
                    return (
                      <td key={i} data-state="inert">
                        –
                      </td>
                    );
                  }
                  return (
                    <td key={i} data-state={paper.count === 0 ? "inert" : undefined}>
                      {paperCount(year, paper)}
                    </td>
                  );
                })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
