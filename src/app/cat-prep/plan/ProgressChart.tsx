// ProgressChart — the student's estimated marks week by week against the path to their target, with a hover readout and a table view
"use client";

import { useId, useState } from "react";
import type { ProgressTrack } from "@/app/cat-prep/models/learner";
import { daysBetween, formatISTDateLong } from "@/lib/dateIST";
import { pathMarksOn } from "@/lib/progressPath";

const W = 600;
const H = 220;
const PAD = { top: 16, right: 64, bottom: 28, left: 36 };
const Y_TICKS = 4;

const shortDate = (date: string) => formatISTDateLong(date).replace(/^\w+, /, "");

export default function ProgressChart({
  progress,
  targetMarks,
  targetPercentile,
  examDate,
}: {
  progress: ProgressTrack;
  targetMarks: number;
  targetPercentile: number;
  examDate: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const { history, start, pathEnd } = progress;
  const totalDays = Math.max(1, daysBetween(start, examDate));
  const yMax = Math.max(10, Math.ceil((Math.max(targetMarks, ...history.map((h) => h.marks)) * 1.15) / 10) * 10);

  const x = (date: string) => PAD.left + (Math.max(0, daysBetween(start, date)) / totalDays) * (W - PAD.left - PAD.right);
  const y = (marks: number) => H - PAD.bottom - (marks / yMax) * (H - PAD.top - PAD.bottom);

  const actual = history.map((h) => `${x(h.date).toFixed(1)},${y(h.marks).toFixed(1)}`).join(" ");
  const path = [
    [start, pathMarksOn(start, progress, targetMarks)],
    [pathEnd, pathMarksOn(pathEnd, progress, targetMarks)],
    [examDate, pathMarksOn(examDate, progress, targetMarks)],
  ].map(([d, m]) => `${x(d as string).toFixed(1)},${y(m as number).toFixed(1)}`).join(" ");
  const last = history[history.length - 1];

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    history.forEach((h, i) => {
      if (Math.abs(x(h.date) - px) < Math.abs(x(history[best].date) - px)) best = i;
    });
    setHover(best);
  }

  const hovered = hover !== null ? history[hover] : null;

  return (
    <figure className="pl-chart">
      <div className="pl-chart__legend" aria-hidden="true">
        <span><i className="pl-chart__key" data-series="you" /> Your estimated marks</span>
        <span><i className="pl-chart__key" data-series="path" /> Path to {targetPercentile} percentile</span>
      </div>
      <div className="pl-chart__plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-desc`}>
          <desc id={`${id}-desc`}>
            Estimated marks from {shortDate(start)} to today, now {last.marks}, against a path reaching {targetMarks} by {shortDate(pathEnd)}.
          </desc>
          {Array.from({ length: Y_TICKS + 1 }, (_, i) => (yMax / Y_TICKS) * i).map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="pl-chart__grid" />
              <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" className="pl-chart__tick">{Math.round(v)}</text>
            </g>
          ))}
          <text x={PAD.left} y={H - 8} className="pl-chart__tick">{shortDate(start)}</text>
          <text x={W - PAD.right} y={H - 8} textAnchor="end" className="pl-chart__tick">CAT {shortDate(examDate)}</text>

          <polyline points={path} className="pl-chart__path" />
          <text x={x(examDate) + 6} y={y(targetMarks) + 4} className="pl-chart__label">Target {targetMarks}</text>

          {history.length > 1 && <polyline points={actual} className="pl-chart__you" />}
          <circle cx={x(last.date)} cy={y(last.marks)} r={4} className="pl-chart__dot" />
          <text x={x(last.date) + 8} y={y(last.marks) - 8} className="pl-chart__label">Now {last.marks}</text>

          {hovered && (
            <g>
              <line x1={x(hovered.date)} x2={x(hovered.date)} y1={PAD.top} y2={H - PAD.bottom} className="pl-chart__crosshair" />
              <circle cx={x(hovered.date)} cy={y(hovered.marks)} r={4} className="pl-chart__dot" />
            </g>
          )}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={W - PAD.left - PAD.right}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
        {hovered && (
          <div className="pl-chart__tip" style={{ left: `${(x(hovered.date) / W) * 100}%` }} role="status">
            <strong>{hovered.marks}</strong> you · <strong>{pathMarksOn(hovered.date, progress, targetMarks)}</strong> path
            <span>{shortDate(hovered.date)}</span>
          </div>
        )}
      </div>
      <details className="pl-chart__table">
        <summary>Show as a table</summary>
        <table className="pl-sections">
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">Your estimated marks</th>
              <th scope="col">Path</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.date}>
                <th scope="row">{shortDate(h.date)}</th>
                <td>{h.marks}</td>
                <td>{pathMarksOn(h.date, progress, targetMarks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
