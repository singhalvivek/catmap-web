// DailyDoseStreakBanner — the streak as a short run of days on a line, or how to start one; the kept streak shows before Firebase answers (P013)
"use client";

import { DAILY_DOSE_STREAK_API_PATH } from "@/constants/routes";
import { USER_CACHE } from "@/constants/userCache";
import { getTodayIST } from "@/lib/dateIST";
import { authedFetch } from "@/app/cat-prep/lib/authedFetch";
import { useSignedInData } from "@/app/cat-prep/lib/useSignedInData";
import {
  isKeptStreak,
  streakBannerState,
  type KeptStreak,
  type StreakData,
} from "@/app/cat-prep/lib/dailyDoseStreak";

async function loadStreak(): Promise<KeptStreak> {
  const day = getTodayIST();
  const res = await authedFetch(DAILY_DOSE_STREAK_API_PATH);
  if (!res.ok) throw new Error(`GET ${DAILY_DOSE_STREAK_API_PATH} ${res.status}`);
  const data = (await res.json()) as StreakData;
  // A request that crossed IST midnight may hold either day's answer, so it is asked again.
  return getTodayIST() === day ? { ...data, date: day } : loadStreak();
}

/** Days drawn in the run. A week reads at a glance; the count beside it carries the rest. */
const RUN_DAYS = 7;

/**
 * The streak as the last week of stops on one line, oldest first, today last. Only the count
 * and today's state are known, so the run is derived from them: an unbroken streak ends today
 * when today is done and yesterday when it is not.
 */
function StreakRun({ streak, doneToday }: { streak: number; doneToday: boolean }) {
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

export default function DailyDoseStreakBanner() {
  const { session, data, failed, fresh } = useSignedInData({
    cache: USER_CACHE.streak,
    load: loadStreak,
    isValid: isKeptStreak,
  });
  // Today only once the session is known, never in the server or hydration render.
  const state = streakBannerState(session.status, data, failed, fresh, session.status === "unknown" ? "" : getTodayIST());

  if (state.status === "loading") {
    return (
      <div className="nk-dd-streak" aria-hidden="true">
        <span className="ed-skeleton" style={{ width: 160, height: 16 }} />
      </div>
    );
  }

  // One way in per page: today's set below carries the sign-in button, so the streak only
  // says what signing in starts.
  if (state.status === "signed-out") {
    return (
      <div className="nk-dd-streak">
        <p className="nk-dd-streak__prompt">Sign in on today&apos;s set and today counts as day one</p>
      </div>
    );
  }

  const { streak, challengeDoneToday } = state.data;

  return (
    <div className="nk-dd-streak">
      <p className="nk-dd-streak__count">
        <span className="nk-dd-streak__figure">{streak}</span>
        {/* Day zero is a beginning, not a failure, and it is the state every new reader
            sees first. */}
        <span className="nk-dd-streak__unit">
          {streak === 0 ? "days so far, today starts it" : `day${streak === 1 ? "" : "s"} in a row`}
        </span>
      </p>
      <StreakRun streak={streak} doneToday={challengeDoneToday} />
      <p className="nk-dd-streak__today" data-done={challengeDoneToday}>
        {challengeDoneToday ? "Today's set is done" : "Today's set is still open"}
      </p>
    </div>
  );
}
