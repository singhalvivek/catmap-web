// SectionSummaryRow — one section on the results screen: its line, counts, time and score
import type { TestSection, SectionResult } from "../../../models/dailyChallenge";
import { formatDuration } from "@/lib/dateIST";
import LineBullet from "@/app/components/LineBullet";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";

type Props = {
  testSection: TestSection;
  sectionResult: SectionResult;
};

/** Seconds spent on a section's questions: what its row shows, and what the result's total adds up. */
export const sectionTimeSeconds = (sectionResult: SectionResult) =>
  Object.values(sectionResult.responses).reduce((sum, r) => sum + r.timeSpentSeconds, 0);

export default function SectionSummaryRow({ testSection, sectionResult }: Props) {
  const sectionTimeSpent = sectionTimeSeconds(sectionResult);
  const correct = Object.values(sectionResult.responses).filter((r) => r.correct).length;
  const wrong = Object.values(sectionResult.responses).filter(
    (r) => !r.correct && r.given !== null
  ).length;
  const unattempted = testSection.questions.length - correct - wrong;
  // A section scored exactly 0 is neither right nor wrong; only a real gain or loss
  // earns the correct/wrong scale.
  const tone = sectionResult.score > 0 ? "correct" : sectionResult.score < 0 ? "wrong" : "inert";
  const subjectId = subjectIdForSection(sectionResult.name);

  return (
    <li className="nk-result__row">
      <span className="nk-result__line">
        {subjectId !== null ? (
          <LineBullet subjectId={subjectId} />
        ) : (
          <span className="nk-result__name">{sectionResult.name}</span>
        )}
      </span>
      <span className="nk-result__counts">
        {correct} correct, {wrong} wrong, {unattempted} left, {formatDuration(sectionTimeSpent)}
      </span>
      <span className="nk-result__marks" data-tone={tone}>
        {sectionResult.score > 0 ? `+${sectionResult.score}` : sectionResult.score}
        <span className="nk-result__of"> / {sectionResult.totalMarks}</span>
      </span>
    </li>
  );
}
