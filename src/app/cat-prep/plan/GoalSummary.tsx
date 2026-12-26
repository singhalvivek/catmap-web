// GoalSummary — the student's numbers in their own language: the goal and where they stand in percentiles, the marks behind them, and each section, every figure explained where it appears
"use client";

import type { GoalPlan, PlanSettings } from "@/app/cat-prep/models/learner";
import { MAX_DAILY_MINUTES, MOCK_FROM_DAYS, TARGET_PERCENTILE_MIN } from "@/constants/plan";
import { coversGoal } from "@/lib/coverage";
import { sectionName } from "./picker/CoverageMeter";
import { formatISTDate } from "@/lib/dateIST";
import type { PlanSettingsPatch } from "@/lib/planSettingsInput";

const hoursPerWeek = (minutesPerDay: number) => `${Math.round((minutesPerDay * 7) / 60)} h`;
/** The first day of the mock weeks: the topic work's own deadline. */
const mockWeeksStart = (examDate: string) => new Date(Date.parse(`${examDate}T00:00:00Z`) - MOCK_FROM_DAYS * 86400000).toISOString().slice(0, 10);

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
  const staleTests = goal.currentSource === "tests" && goal.fewestTests === 0;
  // Own chapters short of the goal are explained by the plan page's own notice; this one is about what topics can reach.
  const ownShort = settings.strategy === "custom" && !coversGoal(goal.coverage.count, goal.coverage.need, goal.coverage.basis.available);
  const reach = goal.reach;
  const shortNames = reach.short.map(sectionName).join(" and ");
  // "Lower" or "higher" only when it is: practice since the tests can count a student above their last scores.
  const latestVsNow =
    goal.latestMarks === null
      ? ""
      : goal.latestMarks > goal.currentMarks + 1
        ? "; one test can swing, so the plan counts you a little lower until another test agrees."
        : goal.latestMarks + 1 < goal.currentMarks
          ? "; your practice since then counts you higher."
          : ".";

  return (
    <>
      <ul className="pl-facts">
        <li>
          <strong>Goal: {settings.targetPercentile} percentile.</strong> The plan aims for about {goal.targetMarks} marks out of {goal.maxMarks}, a
          little above what that percentile usually needs, because papers vary.
        </li>
        <li>
          <strong>You now: around {goal.nowPercentile} percentile</strong> ({goal.currentMarks} marks; likely {goal.nowPercentileRange[0]}–
          {goal.nowPercentileRange[1]} percentile).
          {staleTests
            ? " From your last tests, over two months ago, plus your practice since. A fresh sectional would sharpen this."
            : oneTest && goal.latestPercentile !== null
              ? ` Your latest tests, taken at face value, say about ${goal.latestPercentile} percentile (${goal.latestMarks} marks)${latestVsNow}`
              : goal.currentSource === "tests"
                ? " From your recent tests, allowing for normal swings, plus your practice since."
                : " Partly estimated from your practice."}
        </li>
        {!goal.coverage.need.ceiling && (
          <li>
            <strong>
              {settings.strategy ? "Your chapters" : "The suggested chapters"} cover about {Math.round(goal.coverage.count.total)} questions a paper.
            </strong>{" "}
            Your goal needs{" "}
            {goal.coverage.need.need} of the paper&apos;s 68.
          </li>
        )}
        {goal.phase !== "mock" && t.minutesPerDay > 0 && (
          <li>
            <strong>Time: about {t.minutesPerDay} minutes a day</strong> until the mock weeks start on {formatISTDate(mockWeeksStart(goal.examDate))}, for
            about {Math.round(t.hoursNeeded)} hours of topic work and reviewing it.
          </li>
        )}
        <li>
          <strong>CAT: {formatISTDate(goal.examDate)}</strong>, {Math.max(0, goal.daysLeft)} days away.
        </li>
      </ul>

      {!reach.reachable && !ownShort && (
        <div className="pl-fit" data-fits="no" role="status">
          <p>
            <strong>This plan can&apos;t get you to {settings.targetPercentile} percentile yet.</strong> Made reliable, its topics reach about{" "}
            {reach.percentile} percentile ({reach.marks} marks)
            {reach.short.length > 0 ? `, and leave ${shortNames} below ${reach.short.length > 1 ? "their" : "its"} sectional cutoff` : ""}.
          </p>
          <div className="pl-fit__options">
            {goal.strategy !== "everything" && reach.bestPercentile > reach.percentile && (
              <button type="button" className="ed-btn" data-weight="primary" onClick={() => onApply({ strategy: "everything" })}>
                Prepare everything (reaches about {reach.bestPercentile})
              </button>
            )}
            {reach.percentile >= TARGET_PERCENTILE_MIN && reach.percentile < settings.targetPercentile && (
              <button type="button" className="ed-btn" data-weight="secondary" onClick={() => onApply({ targetPercentile: reach.percentile })}>
                Aim for {reach.percentile} instead
              </button>
            )}
          </div>
        </div>
      )}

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
