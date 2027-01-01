// pyqSections — the syllabus node each exam section rides as a line (an XAT section wears its CAT counterpart's)

import type { PyqSection } from "../models/pyq";
import { PYQ_SECTION_LINE } from "@/constants/pyqPapers";
import { subjectIdForSection } from "../lib/sectionSubject";

/** Read from SUBJECT_META, the one place a section's node id is written down. */
function nodeIdOf(section: PyqSection): number {
  const id = subjectIdForSection(PYQ_SECTION_LINE[section]);
  if (id === null) throw new Error(`No syllabus node for section ${section}`);
  return id;
}

/** data.json node id per section, so a paper's sections can wear their LineBullet. */
export const PYQ_SECTION_SUBJECT_ID = Object.fromEntries(
  (Object.keys(PYQ_SECTION_LINE) as PyqSection[]).map((section) => [section, nodeIdOf(section)])
) as Record<PyqSection, number>;
