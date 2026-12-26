// PickerRow — one chapter in the picker: tick, name, questions a paper, and the student's level and hours; locked when always in or needed by another
"use client";

import type { TopicPlan } from "@/app/cat-prep/models/learner";
import { DILR_SETS_PER_PAPER, LEVEL_LABEL, PAPER_QUESTIONS } from "@/constants/plan";

export type RowLock = { kind: "daily" } | { kind: "strong" } | { kind: "needed"; by: string } | null;

const SET_SIZE = PAPER_QUESTIONS.DILR / DILR_SETS_PER_PAPER;
const PAPERS_SAMPLE = 5;

/** DILR comes in sets: "about a set every paper", "about 2 sets a paper", or "a set in about 2 of every 5 papers". */
function dilrPhrase(perPaper: number): string {
  const sets = perPaper / SET_SIZE;
  if (sets >= 1.5) return `about ${Math.round(sets)} sets a paper`;
  if (sets >= 0.9) return "about a set every paper";
  return `a set in about ${Math.max(1, Math.round(PAPERS_SAMPLE * sets))} of every ${PAPERS_SAMPLE} papers`;
}

export default function PickerRow({ topic, checked, lock, onToggle }: { topic: TopicPlan; checked: boolean; lock: RowLock; onToggle: () => void }) {
  const id = `pk-${topic.key}`;
  const asked = topic.perPaper > 0;
  const detail = [
    topic.section === "DILR" && asked ? dilrPhrase(topic.perPaper) : null,
    lock?.kind === "strong" ? "Strong · counts already" : LEVEL_LABEL[topic.level],
    lock?.kind === "daily" ? "always in your plan: one passage a day" : null,
    lock?.kind === "needed" ? `needed for ${lock.by}` : null,
    lock?.kind !== "strong" && topic.hours > 0 ? `~${topic.hours} h` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="pk-row" data-checked={checked || undefined} data-locked={lock ? true : undefined}>
      <input id={id} type="checkbox" checked={checked} disabled={lock !== null} onChange={onToggle} />
      <label htmlFor={id} className="pk-row__label">
        <span className="pk-row__name">{topic.name}</span>
        <span className="pk-row__detail">{detail}</span>
      </label>
      <span className="pk-row__q">{asked ? `${topic.perPaper} a paper` : "not asked lately"}</span>
    </li>
  );
}
