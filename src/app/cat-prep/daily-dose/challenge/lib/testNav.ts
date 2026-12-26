// testNav — what a test's right-hand "Save" button does on each question, shared by the daily and past-paper test views

/** A question to go to, or the submit confirmation. */
export type SaveStep = { label: string; target: number | "submit" };

/**
 * Answers are kept as they are chosen; the button moves on. As in the CAT exam, on a section's last question it
 * goes back to the section's first question (leaving the section is its own button), and only the last
 * section's last question submits.
 */
export function saveStep(questionIndex: number, questionCount: number, isLastSection: boolean): SaveStep {
  if (questionIndex < questionCount - 1) return { label: "Save & Next →", target: questionIndex + 1 };
  if (isLastSection) return { label: "Save & Submit", target: "submit" };
  return { label: "Save & Go to Q1 →", target: 0 };
}
