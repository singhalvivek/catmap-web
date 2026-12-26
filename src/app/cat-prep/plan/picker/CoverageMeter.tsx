// CoverageMeter — the picker's sticky bar: how many questions a paper the ticked chapters cover against what the goal needs, one message, and the save button
"use client";

import type { CoverageNeed, CoverageCount } from "@/lib/coverage";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import type { TopicPlan } from "@/app/cat-prep/models/learner";
import { DILR_SETS_PER_PAPER, PAPER_QUESTIONS } from "@/constants/plan";

const SECTION_NAME: Record<PyqSection, string> = { VARC: "VARC", DILR: "DILR", QA: "Quant" };
export const sectionName = (s: PyqSection) => SECTION_NAME[s];

/** "at least 13 questions a paper (about 3 sets)" for DILR, "at least 9 questions a paper" elsewhere. */
export function minimumPhrase(s: PyqSection, minimum: number): string {
  const n = Math.ceil(minimum);
  if (s !== "DILR") return `at least ${n} questions a paper`;
  const sets = Math.round(n / (PAPER_QUESTIONS.DILR / DILR_SETS_PER_PAPER));
  return `at least ${n} questions a paper (about ${sets} sets)`;
}

export default function CoverageMeter({
  target,
  count,
  need,
  available,
  short,
  enough,
  supported,
  chip,
  onChip,
  onSave,
  saving,
}: {
  target: number;
  count: CoverageCount;
  need: CoverageNeed;
  available: number;
  short: PyqSection | null;
  /** The chapters reach the goal (see coversGoal). */
  enough: boolean;
  supported: number | null;
  chip: TopicPlan | null;
  onChip: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const fill = Math.min(100, (count.total / available) * 100);
  const tick = Math.min(100, (need.need / available) * 100);
  const covers = supported !== null ? ` These cover a goal of about ${supported}.` : "";

  let message: string;
  if (short) {
    message = `${sectionName(short)} needs ${minimumPhrase(short, need.minimums[short])}: IIMs cut off every section, so no goal is met without it.`;
  } else if (need.ceiling && enough) {
    message = `Every chapter is in, as ${target} percentile needs. What's left is accuracy and speed.`;
  } else if (need.ceiling) {
    message = `${target} percentile needs every chapter; ${Math.round((available - count.total) * 10) / 10} questions a paper are left out.${covers}`;
  } else if (!enough) {
    const more = Math.ceil(need.need - count.total);
    message = `About ${more} more for ${target}${supported !== null ? ` · these cover a goal of about ${supported}` : ""}.`;
  } else {
    message = `Enough for ${target} percentile, if you prepare these well.`;
  }

  return (
    <div className="pk-meter" role="status" aria-live="polite">
      <div className="pk-meter__bar" aria-hidden="true">
        <span className="pk-meter__fill" style={{ width: `${fill}%` }} data-enough={enough || undefined} />
        {!need.ceiling && <span className="pk-meter__tick" style={{ left: `${tick}%` }} />}
      </div>
      <p className="pk-meter__count">
        <strong>{count.total}</strong> of {Math.round(available)} questions a paper
        {need.ceiling ? ` · ${target}: every chapter` : ` · ${target} needs ${need.need}`}
      </p>
      <div className="pk-meter__row">
        <p className="pk-meter__msg">{message}</p>
        {chip && !enough && (
          <button type="button" className="pk-chip" onClick={onChip}>
            + {chip.name} {chip.perPaper}
          </button>
        )}
      </div>
      <button type="button" className="ed-btn pk-meter__save" data-weight="primary" onClick={onSave} disabled={saving || short !== null}>
        {saving ? "Saving…" : short ? `Add ${sectionName(short)} chapters first` : "Use these chapters"}
      </button>
    </div>
  );
}
