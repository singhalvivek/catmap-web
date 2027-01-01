// PyqSectionBullet — a paper section's line bullet: a CAT section as its line, an XAT section on its CAT counterpart's line under its own name
import type { PyqSection } from "../models/pyq";
import { PYQ_SECTION_LINE, PYQ_SECTION_PAGES } from "@/constants/pyqPapers";
import LineBullet from "@/app/components/LineBullet";
import { PYQ_SECTION_SUBJECT_ID } from "../pyq/pyqSections";

export default function PyqSectionBullet({
  section,
  size,
  labelled,
}: {
  section: PyqSection;
  size?: "sm" | "md" | "lg";
  /** Set false where the section's name is already read out beside the bullet. */
  labelled?: boolean;
}) {
  const page = PYQ_SECTION_PAGES[section];
  const ownLine = PYQ_SECTION_LINE[section] === section;
  return (
    <LineBullet
      subjectId={PYQ_SECTION_SUBJECT_ID[section]}
      size={size}
      labelled={labelled}
      label={ownLine ? undefined : { abbr: page.short, name: page.full }}
    />
  );
}
