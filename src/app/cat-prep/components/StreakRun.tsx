// StreakRun — a Daily Dose streak as the last week of stops on one line, today last (P013; shared with the sign-in slides in P018)
import type { CSSProperties } from "react";

/** Days drawn in the run. A week reads at a glance; the count beside it carries the rest. */
const RUN_DAYS = 7;

/**
 * The streak as the last week of stops on one line, oldest first, today last. Only the count
 * and today's state are known, so the run is derived from them: an unbroken streak ends today
 * when today is done and yesterday when it is not.
 */
export default function StreakRun({
  streak,
  doneToday,
  numbered = false,
}: {
  streak: number;
  doneToday: boolean;
  /** Gives each done stop its place among the done stops as --run-done-i, oldest 0, for staggered animation. */
  numbered?: boolean;
}) {
  const pastDays = Math.min(doneToday ? streak - 1 : streak, RUN_DAYS - 1);
  const firstDone = RUN_DAYS - 1 - pastDays;
  const stops = Array.from({ length: RUN_DAYS }, (_, i) => {
    const isToday = i === RUN_DAYS - 1;
    const done = isToday ? doneToday : i >= firstDone;
    const style = numbered && done ? ({ "--run-done-i": i - firstDone } as CSSProperties) : undefined;
    return { done, isToday, style };
  });

  return (
    <ol className="nk-dd-run" aria-hidden="true">
      {stops.map((stop, i) => (
        <li key={i} className="nk-dd-run__stop" data-done={stop.done} data-today={stop.isToday} style={stop.style} />
      ))}
    </ol>
  );
}
