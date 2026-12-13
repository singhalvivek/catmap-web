// sectionNodes — each practice section's data.json node id, for the line bullet in its header
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";

export const QA_NODE_ID = subjectIdForSection("Quant") ?? undefined;
export const DILR_NODE_ID = subjectIdForSection("DILR") ?? undefined;
export const VARC_NODE_ID = subjectIdForSection("VARC") ?? undefined;
