// StripMap — the selected section drawn like the line map above a metro door: stations, progress, next stop
import Link from "next/link";
import type { Node } from "../models/node";
import { SUBJECT_LINE } from "../lib/subjectMeta";
import { stationState, type LineProgress } from "../lib/lineProgress";
import { HOME_COUNTS } from "@/app/lib/homeCounts";
import { DAILY_DOSE_PATH, PYQ_INDEX } from "@/constants/routes";
import Scroller from "@/app/components/Scroller";

export default function StripMap({
  subjectId,
  line,
  lessonCounts,
  onStation,
  onNext,
}: {
  subjectId: number;
  line: LineProgress;
  /** Openable lesson links per subtopic id. */
  lessonCounts: Record<number, number>;
  /** Opens a topic in the route below and brings it into view. */
  onStation: (topic: Node) => void;
  /** Opens the next unread subtopic's lessons. */
  onNext: (subtopic: Node) => void;
}) {
  const { stations, next } = line;
  // A section with no topics yet would otherwise read as "Line complete".
  if (stations.length === 0) return null;
  // Every leg up to the next stop has been travelled; with no next stop, all of them have.
  const reached = next ? next.station : stations.length;
  const nextLessons = next ? (lessonCounts[next.subtopic.id] ?? 0) : 0;

  return (
    <section className="nk-strip" data-line={SUBJECT_LINE[subjectId]} aria-label="Line map">
      <div className="nk-strip__head">
        {next ? (
          <div className="nk-strip__next">
            <span className="nk-strip__label">Next stop</span>
            <button type="button" className="nk-strip__go" onClick={() => onNext(next.subtopic)}>
              {next.subtopic.title}
            </button>
            <span className="nk-strip__where">
              {stations[next.station].topic.title}
              {nextLessons > 0 && `, ${nextLessons} lesson${nextLessons === 1 ? "" : "s"}`}
            </span>
          </div>
        ) : (
          <div className="nk-strip__next">
            <span className="nk-strip__label">Line complete</span>
            <Link href={PYQ_INDEX} className="nk-strip__go">
              Change here for past papers
            </Link>
            <span className="nk-strip__where">Every subtopic on this line is marked read</span>
          </div>
        )}
        <Link href={DAILY_DOSE_PATH} className="nk-strip__aside">
          Today&apos;s Daily Dose
        </Link>
      </div>

      <Scroller activeSelector='[data-next="true"]'>
        <ol className="nk-strip__line">
          {stations.map((station, i) => (
            <li
              key={station.topic.id}
              className="nk-strip__stop"
              data-travelled={i < reached}
              data-next={i === next?.station}
            >
              <button
                type="button"
                className="nk-strip__station"
                onClick={() => onStation(station.topic)}
                aria-label={`${station.topic.title}, ${station.done} of ${station.subtopics.length} subtopics read`}
              >
                <span className="nk-strip__flag" aria-hidden="true">
                  {i === next?.station ? "Next" : ""}
                </span>
                <span className="nk-roundel" data-state={stationState(station)} aria-hidden="true" />
                <span className="nk-strip__name">{station.topic.title}</span>
                <span className="nk-strip__count">{station.subtopics.length} subtopics</span>
              </button>
            </li>
          ))}
          {/* Every line ends at the same interchange: the official papers. */}
          <li className="nk-strip__stop" data-terminus="true">
            <Link href={PYQ_INDEX} className="nk-strip__station">
              <span className="nk-strip__flag" aria-hidden="true" />
              <span className="nk-roundel" data-state="interchange" aria-hidden="true" />
              <span className="nk-strip__name">Past papers</span>
              <span className="nk-strip__count">{HOME_COUNTS.pyqPapers} papers</span>
            </Link>
          </li>
        </ol>
      </Scroller>
    </section>
  );
}
