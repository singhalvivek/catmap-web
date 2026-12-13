// pyqSections — the three exam sections in sitting order, and the syllabus node each one rides as a line

import type { PyqSection } from "../models/pyq";
import { subjectIdForSection } from "../lib/sectionSubject";

/** Read from SUBJECT_META, the one place a section's node id is written down. */
function nodeIdOf(section: PyqSection): number {
  const id = subjectIdForSection(section);
  if (id === null) throw new Error(`No syllabus node for section ${section}`);
  return id;
}

/** The order the CAT sits its sections in, which every paper view follows. */
export const PYQ_SECTION_ORDER: readonly PyqSection[] = ["VARC", "DILR", "QA"];

/** data.json node id per section, so a paper's sections can wear their LineBullet. */
export const PYQ_SECTION_SUBJECT_ID = Object.fromEntries(
  PYQ_SECTION_ORDER.map((section) => [section, nodeIdOf(section)])
) as Record<PyqSection, number>;
