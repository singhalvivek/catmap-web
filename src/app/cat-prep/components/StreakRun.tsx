// StreakRun — a Daily Dose streak as the last week of stops on one line, today last (P013; shared with the sign-in slides in P018)

/** Days drawn in the run. A week reads at a glance; the count beside it carries the rest. */
const RUN_DAYS = 7;

/**
 * The streak as the last week of stops on one line, oldest first, today last. Only the count
 * and today's state are known, so the run is derived from them: an unbroken streak ends today
 * when today is done and yesterday when it is not.
 */
export default function StreakRun({ streak, doneToday }: { streak: number; doneToday: boolean }) {
  const pastDays = Math.min(doneToday ? streak - 1 : streak, RUN_DAYS - 1);
  const stops = Array.from({ length: RUN_DAYS }, (_, i) => {
    const isToday = i === RUN_DAYS - 1;
    const done = isToday ? doneToday : i >= RUN_DAYS - 1 - pastDays;
    return { done, isToday };
  });

  return (
    <ol className="nk-dd-run" aria-hidden="true">
      {stops.map((stop, i) => (
        <li key={i} className="nk-dd-run__stop" data-done={stop.done} data-today={stop.isToday} />
      ))}
    </ol>
  );
}
