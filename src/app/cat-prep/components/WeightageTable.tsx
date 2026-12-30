// WeightageTable — one CAT section's topics ranked by recent question count, with share of the section and the count in each year
import Link from "next/link";
import type { PyqTopicWeight } from "@/lib/pyqTopicQuery";
import { formatShare } from "@/lib/pyqTopicQuery";
import { pyqTopicPagePath } from "@/constants/routes";
import { PYQ_TOPIC_NODE } from "@/constants/topicWeightage";
import { syllabusNodeHref } from "@/app/cat-prep/lib/nodeMetadata";
import LineBullet from "@/app/components/LineBullet";

type Props = {
  headingId: string;
  label: string;
  subjectId: number | null;
  /** The questions the section had in the recent window, which the shares are of. */
  sectionQuestions: number;
  recentYears: readonly number[];
  rows: PyqTopicWeight[];
};

export default function WeightageTable({ headingId, label, subjectId, sectionQuestions, recentYears, rows }: Props) {
  const years = rows[0]?.byYear.map((y) => y.year) ?? [];
  const recentRange = `${recentYears[0]}–${recentYears[recentYears.length - 1]}`;
  return (
    <div className="np-topic-index__section">
      <h3 id={headingId} className="np-topic-index__title">
        {subjectId != null && <LineBullet subjectId={subjectId} size="sm" labelled={false} />}
        {label}
        <span className="np-topic-index__aside">{sectionQuestions} questions, {recentRange}</span>
      </h3>
      {/* Focusable so a keyboard can scroll the table sideways on a phone. */}
      <div className="np-topic-index__scroll" role="region" aria-labelledby={headingId} tabIndex={0}>
        <table className="np-topic-index__table">
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Last {recentYears.length} years</th>
              <th scope="col">Share</th>
              {years.map((year) => (
                <th key={year} scope="col">
                  {year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ topic, recent, share, byYear }) => {
              const practiceHref = pyqTopicPagePath(topic.slug);
              const nodeId = PYQ_TOPIC_NODE[topic.slug];
              const nodeHref = nodeId === undefined ? undefined : syllabusNodeHref(nodeId);
              return (
                <tr key={topic.slug}>
                  <th scope="row">
                    {nodeHref ? (
                      <Link href={nodeHref} prefetch={false}>
                        {topic.name}
                      </Link>
                    ) : (
                      topic.name
                    )}
                    <Link
                      href={practiceHref}
                      prefetch={false}
                      className="np-topic-index__practise"
                      aria-label={`Practise ${topic.name} questions`}
                    >
                      Practise
                    </Link>
                  </th>
                  <td className="np-topic-index__total">{recent}</td>
                  <td>{formatShare(share)}</td>
                  {byYear.map(({ year, count }) => (
                    <td key={year} data-state={count === 0 ? "inert" : undefined}>
                      {count}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
