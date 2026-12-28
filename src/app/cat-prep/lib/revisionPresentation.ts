// revisionPresentation — pure display helpers for revision notes: anchors, "Asked in" chips, and TeX delimiters
import type { RuleAskedIn } from "../models/revision";
import { PYQ_INDEX } from "@/constants/routes";
import { pyqPaperSearchName } from "@/constants/pyqPapers";
import { pyqQuestionAnchorId } from "@/lib/pyqPresentation";

/** The notes section's own anchor on a learning page. */
export const REVISION_NOTES_ANCHOR = "revision-notes";

/** Where a rule sits on its learning page; "Concept behind" links land here. */
export function ruleAnchorId(ruleId: string): string {
  return `rule-${ruleId}`;
}

/** The chip text: "2024 S1 Q12", or "2008 Q12" for a paper with no slots. */
export function askedInLabel(asked: RuleAskedIn): string {
  const slot = asked.slot ? ` S${asked.slot}` : "";
  return `${asked.year}${slot} Q${asked.n}`;
}

/** The chip's accessible name, which spells out what the short label abbreviates. */
export function askedInDescription(asked: RuleAskedIn): string {
  return `${pyqPaperSearchName({ examYear: asked.year, examSlot: asked.slot })}, ${asked.section} question ${asked.n}`;
}

/** The question on its paper page, at the anchor the paper reader gives it. */
export function askedInHref(asked: RuleAskedIn): string {
  return `${PYQ_INDEX}/${asked.paper}#${pyqQuestionAnchorId(asked.section, asked.n)}`;
}

/** The first `visible` items stay on show; the rest fold behind "+N more". */
export function splitVisible<T>(items: readonly T[], visible: number): { shown: T[]; folded: T[] } {
  return { shown: items.slice(0, visible), folded: items.slice(visible) };
}

// The site's MathJax config replaces the inline delimiters with "$$" and "$" but leaves the
// display defaults, so "\[…\]" is display maths whatever "$$" ends up meaning there.
export function displayTex(tex: string): string {
  return `\\[${tex}\\]`;
}

export function inlineTex(tex: string): string {
  return `$${tex}$`;
}
