// TopicRow — one station on Learn's route: a topic that opens to show its subtopics as stops
"use client";

import { Node } from "../models/node";
import { ProgressStatus } from "../models/progress";
import SubtopicChip from "./SubtopicChip";
import { stationState, topicAnchorId, type LineStation } from "../lib/lineProgress";

export default function TopicRow({
  station,
  reached,
  travelled,
  isNext,
  onSelectNode,
  selectedId,
  progress,
  lessonCounts,
  isOpen,
  onToggle,
}: {
  station: LineStation;
  /** The reader has arrived here: the leg into this station is drawn solid. */
  reached: boolean;
  /** The reader has passed here: the leg out of this station is drawn solid. */
  travelled: boolean;
  /** This station holds the next unread subtopic. */
  isNext: boolean;
  /** Openable lesson links per subtopic id, for the stops' right-hand column. */
  lessonCounts?: Record<number, number>;
  onSelectNode: (node: Node) => void;
  selectedId: number | null;
  progress: Record<number, ProgressStatus>;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const { topic, subtopics, done } = station;

  return (
    <div
      className="nk-topic"
      id={topicAnchorId(topic.id)}
      data-open={isOpen}
      data-reached={reached}
      data-travelled={travelled}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="nk-topic__head"
      >
        <span
          className="nk-roundel"
          data-state={stationState(station)}
          data-next={isNext}
          aria-hidden="true"
        />
        <span className="nk-topic__title">{topic.title}</span>
        {isNext && <span className="nk-topic__tag">Next stop</span>}
        <span className="nk-topic__meta">
          {done > 0 ? `${done} of ${subtopics.length} read` : `${subtopics.length} subtopics`}
        </span>
        <svg
          className="nk-topic__chev"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 4.5 L6 7.5 L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Grid-rows collapse rather than a max-height cap, so a long topic is never clipped. */}
      <div className="ed-collapse" data-open={isOpen}>
        <div>
          <div className="nk-topic__stops">
            {subtopics.map((s, i) => (
              <SubtopicChip
                key={s.id}
                index={i}
                lessonCount={lessonCounts?.[s.id] ?? 0}
                isLast={i === subtopics.length - 1}
                node={s}
                isSelected={selectedId === s.id}
                onClick={onSelectNode}
                progress={progress}
              />
            ))}
            {subtopics.length === 0 && <span className="nk-topic__empty">Subtopics coming soon</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
