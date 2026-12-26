// GoalSummary — the student's numbers in their own language: the goal and where they stand in percentiles, the marks behind them, and each section, every figure explained where it appears
"use client";

import type { GoalPlan, PlanSettings } from "@/app/cat-prep/models/learner";
import { MAX_DAILY_MINUTES } from "@/constants/plan";
import { formatISTDate } from "@/lib/dateIST";
import type { PlanSettingsPatch } from "@/lib/planSettingsInput";

const hoursPerWeek = (minutesPerDay: number) => `${Math.round((minutesPerDay * 7) / 60)} h`;

export default function GoalSummary({
  goal,
  settings,
  onApply,
}: {
  goal: GoalPlan;
  settings: PlanSettings;
  onApply: (change: PlanSettingsPatch) => void;
}) {
  const t = goal.time;
  const other = goal.strategy === "everything" ? goal.strategyTimes.selective : null;
  const oneTest = goal.latestMarks !== null && goal.fewestTests <= 1;

  return (
    <>
      <ul className="pl-facts">
        <li>
          <strong>Goal: {settings.targetPercentile} percentile.</strong> The plan aims for about {goal.targetMarks} marks out of {goal.maxMarks}, a
          little above what that percentile usually needs, because papers vary.
        </li>
        <li>
          <strong>You now: around {goal.nowPercentile} percentile</strong> ({goal.currentMarks} marks; likely {goal.nowPercentileRange[0]}–
          {goal.nowPercentileRange[1]}).
          {oneTest && goal.latestPercentile !== null
            ? goal.latestPercentile >= settings.targetPercentile
              ? ` Your latest tests, taken at face value, say ${goal.latestPercentile} (${goal.latestMarks} marks), already above your goal. One test can swing, so the plan counts you lower until another test or more practice agrees.`
              : ` Your latest tests, taken at face value, say ${goal.latestPercentile} (${goal.latestMarks} marks); one test can swing, so the plan counts you a little lower until another test agrees.`
            : goal.currentSource === "tests"
              ? " From your recent tests, allowing for normal swings, plus your practice since."
              : " Partly estimated from your practice."}
        </li>
        {!goal.coverage.need.ceiling && (
          <li>
            <strong>Your chapters cover about {Math.round(goal.coverage.count.total)} questions a paper.</strong> Your goal needs{" "}
            {goal.coverage.need.need} of the paper&apos;s 68.
          </li>
        )}
        <li>
          <strong>CAT: {formatISTDate(goal.examDate)}</strong>, {Math.max(0, goal.daysLeft)} days away.
        </li>
      </ul>

      {!t.fits && (
        <div className="pl-fit" data-fits="no" role="status">
          <p>
            {goal.daysLeft <= 0
              ? "This year's exam date has passed. The plan moves to next year's CAT on your next visit."
              : `This plan is a lot: about ${Math.round(t.hoursNeeded)} hours of topic work, more than ${hoursPerWeek(MAX_DAILY_MINUTES)} a week.${
                  t.fittingPercentile !== null || other ? " Choose one:" : " Fewer chapters would make it lighter."
                }`}
          </p>
          {goal.daysLeft > 0 && (t.fittingPercentile !== null || other) && (
            <div className="pl-fit__options">
              {t.fittingPercentile !== null && (
                <button type="button" className="ed-btn" data-weight="secondary" onClick={() => onApply({ targetPercentile: t.fittingPercentile! })}>
                  Aim for {t.fittingPercentile} percentile
                </button>
              )}
              {other && (
                <button type="button" className="ed-btn" data-weight="secondary" onClick={() => onApply({ strategy: "selective" })}>
                  Only my best chapters (about {Math.round(other.hoursNeeded)} h)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <table className="pl-sections">
        <caption className="pf-hint">Marks in each section, out of the section&apos;s total</caption>
        <thead>
          <tr>
            <th scope="col">Section</th>
            <th scope="col">You now</th>
            <th scope="col">At least</th>
            <th scope="col">Plan aims for</th>
            <th scope="col">Out of</th>
          </tr>
        </thead>
        <tbody>
          {goal.sections.map((s) => (
            <tr key={s.section}>
              <th scope="row">{s.section}</th>
              <td>{s.current}</td>
              <td>{s.minimum}</td>
              <td>{s.target}</td>
              <td>{s.maxMarks}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pf-hint pl-footnote">&ldquo;At least&rdquo;: no section should fall below this, or it drags your overall percentile down.</p>
    </>
  );
}
