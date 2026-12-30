// PyqTopicYearCounts — one topic's question count in each offered year and on each slot's paper, every count linking to where those questions are
import Link from "next/link";
import { pyqTopicPagePath } from "@/constants/routes";
import { pyqPaperSearchName } from "@/constants/pyqPapers";
import { pyqTopicYearAnchor, type PyqTopicPaperSize, type PyqTopicYearPapers } from "@/lib/pyqTopicQuery";

export default function PyqTopicYearCounts({
  topicSlug,
  name,
  headingId,
  years,
  pages,
}: {
  topicSlug: string;
  name: string;
  /** The heading the table is labelled by. */
  headingId: string;
  years: PyqTopicYearPapers[];
  pages: PyqTopicPaperSize[][];
}) {
  const slots = Math.max(...years.map((y) => y.papers.length));
  const pageOf = new Map(pages.flatMap((page, i) => page.map((p) => [p.paperSlug, i] as const)));

  return (
    // Focusable so a keyboard can scroll the table sideways on a phone.
    <div className="np-topic-index__scroll" role="region" aria-labelledby={headingId} tabIndex={0}>
      <table className="np-topic-index__table" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Questions</th>
            {Array.from({ length: slots }, (_, i) => (
              <th key={i} scope="col">
                Slot {i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years.map(({ year, total, papers }) => (
            <tr key={year}>
              <th scope="row">CAT {year}</th>
              <td className="np-topic-index__total" data-state={total === 0 ? "inert" : undefined}>
                {total}
              </td>
              {Array.from({ length: slots }, (_, i) => {
                const paper = papers[i];
                if (!paper) {
                  return (
                    <td key={i} data-state="inert">
                      –
                    </td>
                  );
                }
                const pageIndex = pageOf.get(paper.paperSlug);
                return (
                  <td key={i} data-state={paper.count === 0 ? "inert" : undefined}>
                    {pageIndex === undefined ? (
                      paper.count
                    ) : (
                      <Link
                        href={`${pyqTopicPagePath(topicSlug, pageIndex)}#${pyqTopicYearAnchor(year)}`}
                        prefetch={false}
                        aria-label={`${paper.count} ${name} questions in ${pyqPaperSearchName({ examYear: year, examSlot: paper.examSlot })}`}
                      >
                        {paper.count}
                      </Link>
                    )}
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
