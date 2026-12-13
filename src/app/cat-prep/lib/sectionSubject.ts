// sectionSubject — the data.json section node behind a section name, so any surface can draw its line bullet
import { SUBJECT_META } from "./subjectMeta";

/** Names other data sources use for a section, mapped to the SUBJECT_META abbreviation. */
const ALIASES: Record<string, string> = {
  quant: "QA",
  quantitative: "QA",
  "quantitative aptitude": "QA",
  "quantitative ability": "QA",
};

/**
 * Practice chapters say "Quant", tests and PYQs say "QA", "DILR" or "VARC". Returns the
 * section's node id (QA 2, DILR 3, VARC 4), or null for a name that is not a CAT section,
 * such as a hand-set quiz's own title.
 */
export function subjectIdForSection(name: string): number | null {
  const abbr = ALIASES[name.trim().toLowerCase()] ?? name.trim().toUpperCase();
  const entry = Object.entries(SUBJECT_META).find(([, meta]) => meta.abbr === abbr);
  return entry ? Number(entry[0]) : null;
}
