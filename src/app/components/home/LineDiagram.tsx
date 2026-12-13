// LineDiagram — the syllabus drawn as a metro diagram: three section lines meeting at the past papers
import type { CSSProperties } from "react";
import Link from "next/link";
import LineBullet from "@/app/components/LineBullet";
import { HOME_COUNTS, NEWEST_PYQ, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";
import { HOME_LINES, subtopicLabel, type HomeLine } from "./homeLines";

/*
 * Wide layout, in viewBox units (rendered about 1:1 at desktop width). Every line runs flat
 * through its stations, then bends at 45 degrees into the interchange, so the geometry is
 * the classic diagram grammar: 0 and 45 degree segments only.
 */
const VIEW_W = 1220;
const VIEW_H = 480;
const ROW_GAP = 160;
const HUB = { x: 990, y: 250 };
const LINE_START = 96;
const FIRST_STOP = 176;
const LAST_STOP = 760;

function rowY(index: number, count: number): number {
  return HUB.y + (index - (count - 1) / 2) * ROW_GAP;
}

function stopX(index: number, count: number): number {
  if (count === 1) return FIRST_STOP;
  return FIRST_STOP + (index * (LAST_STOP - FIRST_STOP)) / (count - 1);
}

/** Flat to the bend, then one 45 degree leg into the hub; the middle line runs straight in. */
function linePath(y: number): string {
  const rise = Math.abs(HUB.y - y);
  if (rise === 0) return `M${LINE_START} ${y} H${HUB.x}`;
  return `M${LINE_START} ${y} H${HUB.x - rise} L${HUB.x} ${HUB.y}`;
}

/** Exact length of linePath, so the entrance can draw it with a dash of that length. */
function lineLength(y: number): number {
  const rise = Math.abs(HUB.y - y);
  return HUB.x - rise - LINE_START + rise * Math.SQRT2;
}

type DrawStyle = CSSProperties & { "--nk-len": number };

function WideDiagram({ lines }: { lines: HomeLine[] }) {
  return (
    <svg
      className="nk-dia__wide"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="group"
      aria-label="The CAT syllabus as three lines, one per section, meeting at the past papers"
    >
      {lines.map((line, i) => {
        const y = rowY(i, lines.length);
        const style: DrawStyle = {
          "--nk-len": Math.ceil(lineLength(y)),
          animationDelay: `${i * 120}ms`,
        };
        return (
          <path
            key={line.subjectId}
            className="nk-dia__track"
            data-line={line.line}
            d={linePath(y)}
            style={style}
          />
        );
      })}

      {lines.map((line, i) => {
        const y = rowY(i, lines.length);
        return (
          <g key={line.subjectId} data-line={line.line}>
            <foreignObject x={0} y={y - 16} width={LINE_START - 12} height={32}>
              <div className="nk-dia__bullet">
                <LineBullet subjectId={line.subjectId} size="lg" labelled={false} />
              </div>
            </foreignObject>
            <text className="nk-dia__line-name" x={LINE_START} y={y - 24}>
              {line.name}
            </text>

            {line.stations.map((station, si) => {
              const x = stopX(si, line.stations.length);
              return (
                <Link
                  key={station.id}
                  href={station.href}
                  className="nk-dia__stop"
                  aria-label={`${station.name}, ${subtopicLabel(station.subtopics)}`}
                >
                  <circle cx={x} cy={y} r={8} />
                  <text className="nk-dia__name" x={x} y={y + 34} textAnchor="middle">
                    {station.name}
                  </text>
                  <text className="nk-dia__count" x={x} y={y + 54} textAnchor="middle">
                    {subtopicLabel(station.subtopics)}
                  </text>
                </Link>
              );
            })}
          </g>
        );
      })}

      {NEWEST_PYQ && (
        <Link
          href={NEWEST_PYQ.href}
          className="nk-dia__hub"
          aria-label={`Past papers interchange: ${NEWEST_PYQ.label}`}
        >
          <circle cx={HUB.x} cy={HUB.y} r={20} />
          <text className="nk-dia__hub-kicker" x={HUB.x + 36} y={HUB.y - 26}>
            Past papers
          </text>
          <text className="nk-dia__hub-name" x={HUB.x + 36} y={HUB.y + 6}>
            {NEWEST_PYQ.label}
          </text>
          <text className="nk-dia__count" x={HUB.x + 36} y={HUB.y + 30}>
            {HOME_COUNTS.pyqPapers} papers, {PYQ_YEAR_RANGE}
          </text>
        </Link>
      )}
    </svg>
  );
}

/** Phone and tablet: the same lines turned upright and stacked, then joined at the hub. */
function UprightDiagram({ lines }: { lines: HomeLine[] }) {
  return (
    <div className="nk-dia__upright">
      {lines.map((line) => (
        <section key={line.subjectId} className="nk-dia__vline" data-line={line.line}>
          <p className="nk-dia__vhead">
            <LineBullet subjectId={line.subjectId} labelled={false} />
            <span>{line.name}</span>
          </p>
          <ol className="nk-dia__vtrack">
            {line.stations.map((station) => (
              <li key={station.id}>
                <Link href={station.href} className="nk-dia__vstop">
                  <span className="nk-dia__vname">{station.name}</span>
                  <span className="nk-dia__vcount">{subtopicLabel(station.subtopics)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {NEWEST_PYQ && (
        <Link href={NEWEST_PYQ.href} className="nk-dia__vhub">
          <svg className="nk-dia__join" viewBox="0 0 56 64" aria-hidden="true">
            {lines.map((line, i) => {
              const x = 8 + i * (40 / Math.max(1, lines.length - 1));
              return (
                <path
                  key={line.subjectId}
                  data-line={line.line}
                  d={`M${x} 0 V16 L28 ${16 + Math.abs(28 - x)} V44`}
                />
              );
            })}
            <circle cx={28} cy={48} r={12} />
          </svg>
          <span>
            <span className="nk-dia__vkicker">Past papers</span>
            <span className="nk-dia__vhubname">{NEWEST_PYQ.label}</span>
            <span className="nk-dia__vcount">
              {HOME_COUNTS.pyqPapers} papers, {PYQ_YEAR_RANGE}
            </span>
          </span>
        </Link>
      )}
    </div>
  );
}

export default function LineDiagram() {
  if (HOME_LINES.length === 0) return null;

  return (
    <figure className="nk-dia" aria-labelledby="nk-dia-key">
      <WideDiagram lines={HOME_LINES} />
      <UprightDiagram lines={HOME_LINES} />

      {/* The counts the old figures band showed live in the map key now, so the section keeps
          its analytics id: a reader who reaches this line has seen the same numbers. */}
      <figcaption className="nk-dia__key" id="nk-dia-key" data-section="figures">
        <span>Every station is a topic page with its lessons</span>
        <span className="nk-dia__totals">
          <span>
            <b>{HOME_COUNTS.subtopics}</b> subtopics
          </span>
          <span>
            <b>{HOME_COUNTS.resourceLinks}</b> lesson links
          </span>
          <span>
            <b>{HOME_COUNTS.practiceQuestions}+</b> practice questions
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
