// PyqTopicIndex — every past-paper topic as a table of its question count per exam year, each topic linking to its own page
import Link from "next/link";
import type { PyqTopicCounts } from "@/app/cat-prep/models/pyq";
import { pyqTopicYearTable } from "@/lib/pyqTopicQuery";
import { pyqTopicPagePath } from "@/constants/routes";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";
import LineBullet from "@/app/components/LineBullet";

export default function PyqTopicIndex({ counts }: { counts: PyqTopicCounts }) {
  const { years, sections } = pyqTopicYearTable(counts);
  return (
    <>
      {sections.map(({ section, label, groups }) => {
        const subjectId = subjectIdForSection(section);
        const headingId = `pyq-topic-index-${section.toLowerCase()}`;
        return (
          <div key={section} className="np-topic-index__section">
            <h3 id={headingId} className="np-topic-index__title">
              {subjectId != null && <LineBullet subjectId={subjectId} size="sm" labelled={false} />}
              {label}
            </h3>
            {/* Focusable so a keyboard can scroll the table sideways on a phone. */}
            <div className="np-topic-index__scroll" role="region" aria-labelledby={headingId} tabIndex={0}>
              <table className="np-topic-index__table" aria-labelledby={headingId}>
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col">Total</th>
                    {years.map((year) => (
                      <th key={year} scope="col">
                        {year}
                      </th>
                    ))}
                  </tr>
                </thead>
                {groups.map(({ group, rows }) => (
                  <tbody key={group}>
                    <tr>
                      <th scope="rowgroup" colSpan={years.length + 2} className="np-topic-index__group">
                        <span className="np-topic-index__group-name">{group}</span>
                      </th>
                    </tr>
                    {rows.map(({ topic, byYear, total }) => (
                      <tr key={topic.slug}>
                        <th scope="row">
                          {/* Prefetching every topic page would be a request per topic. A topic with no
                              question has no page, so it stays plain text. */}
                          {total > 0 ? (
                            <Link href={pyqTopicPagePath(topic.slug)} prefetch={false}>
                              {topic.name}
                            </Link>
                          ) : (
                            topic.name
                          )}
                        </th>
                        <td className="np-topic-index__total">{total}</td>
                        {byYear.map(({ year, count }) => (
                          <td key={year} data-state={count === 0 ? "inert" : undefined}>
                            {count}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </div>
        );
      })}
    </>
  );
}
