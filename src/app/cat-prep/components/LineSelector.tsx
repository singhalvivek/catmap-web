// LineSelector — Learn's section switcher: QA, DILR and VARC as three transit lines to choose from
import type { Node } from "../models/node";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";
import type { LineProgress } from "../lib/lineProgress";
import LineBullet from "@/app/components/LineBullet";

export default function LineSelector({
  subjects,
  lines,
  activeId,
  onSelect,
}: {
  subjects: Node[];
  /** lineProgress for each subject, in the same order. */
  lines: LineProgress[];
  activeId: number;
  onSelect: (subject: Node) => void;
}) {
  return (
    <div className="nk-lines" role="group" aria-label="CAT sections">
      {subjects.map((subject, i) => {
        const meta = SUBJECT_META[subject.id];
        const line = lines[i];
        if (!meta || !line) return null;
        const pct = line.total > 0 ? Math.round((line.done / line.total) * 100) : 0;
        return (
          <button
            key={subject.id}
            type="button"
            className="nk-lines__tab"
            data-line={SUBJECT_LINE[subject.id]}
            aria-pressed={activeId === subject.id}
            aria-label={`${meta.abbr}, ${meta.label}, ${pct}% read`}
            onClick={() => onSelect(subject)}
          >
            <LineBullet subjectId={subject.id} size="lg" labelled={false} />
            <span className="nk-lines__text">
              <span className="nk-lines__name">{meta.label}</span>
              {/* Progress only once there is some: a row of "0 read" says nothing yet. */}
              <span className="nk-lines__meta">
                {line.done > 0
                  ? `${line.done} of ${line.total} read`
                  : `${line.stations.length} topics, ${line.total} subtopics`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
