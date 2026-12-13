// LineBullet — a CAT section shown as a metro line badge in its line colour
import { SUBJECT_LINE, SUBJECT_META } from "@/app/cat-prep/lib/subjectMeta";

type Props = {
  /** data.json node id of the section: QA 2, DILR 3, VARC 4. */
  subjectId: number;
  size?: "sm" | "md" | "lg";
  /** Set false where the section's full name is already read out beside the bullet. */
  labelled?: boolean;
};

export default function LineBullet({ subjectId, size = "md", labelled = true }: Props) {
  const meta = SUBJECT_META[subjectId];
  const line = SUBJECT_LINE[subjectId];
  if (!meta || !line) return null;

  return (
    <span
      className="nk-bullet"
      data-line={line}
      data-size={size}
      aria-label={labelled ? meta.label : undefined}
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
    >
      {meta.abbr}
    </span>
  );
}
