// profilePayload — everything the profile page loads, as one copy kept for its next visit (P013)
import type { User } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { PROFILE_ACTIVITY_API_PATH, PYQ_MOCK_TREND_API_PATH } from "@/constants/routes";
import type { ProfileActivity } from "../models/profile";
import type { MockTrendPoint } from "../models/analysis";
import { ProgressStatus } from "../models/progress";
import { authedFetch } from "./authedFetch";
import { getAllProgressStatuses } from "./progressStore";
import { isProgressMap, type ProgressMap } from "./progressMap";

export type ProfileExtra = { completed: number; started: number; percentylAnswered: number };

export type ProfilePayload = {
  activity: ProfileActivity;
  trend: MockTrendPoint[];
  statuses: ProgressMap;
  extra: ProfileExtra;
};

export const NO_ACTIVITY: ProfileActivity = {
  days: [],
  totals: { mocks: 0, daily: 0, practice: 0, questions: 0, activeDays: 0, streak: 0 },
};
export const NO_EXTRA: ProfileExtra = { completed: 0, started: 0, percentylAnswered: 0 };

/**
 * Any part failing throws, so useSignedInData keeps the copy it has rather than keeping empty
 * figures from an outage over real ones. With nothing kept, the profile shows empty, as it did
 * when a load failed before.
 */
export async function loadProfile(user: User): Promise<ProfilePayload> {
  const [actRes, trendRes, statuses, practiceSnap] = await Promise.all([
    authedFetch(PROFILE_ACTIVITY_API_PATH),
    authedFetch(PYQ_MOCK_TREND_API_PATH),
    getAllProgressStatuses(user.uid),
    getDocs(collection(db, "users", user.uid, "practiceProgress")),
  ]);
  if (!actRes.ok) throw new Error(`GET ${PROFILE_ACTIVITY_API_PATH} ${actRes.status}`);
  if (!trendRes.ok) throw new Error(`GET ${PYQ_MOCK_TREND_API_PATH} ${trendRes.status}`);
  const sv = Object.values(statuses);
  let percentylAnswered = 0;
  practiceSnap.forEach((d) => {
    const data = d.data() as { answers?: Record<string, string> };
    percentylAnswered += Object.keys(data.answers ?? {}).length;
  });
  return {
    activity: (await actRes.json()) as ProfileActivity,
    trend: (await trendRes.json()) as MockTrendPoint[],
    statuses,
    extra: {
      completed: sv.filter((s) => s === ProgressStatus.COMPLETED).length,
      started: sv.filter((s) => s === ProgressStatus.IN_PROGRESS).length,
      percentylAnswered,
    },
  };
}

export function isProfilePayload(value: unknown): value is ProfilePayload {
  if (typeof value !== "object" || value === null) return false;
  const { activity, trend, statuses, extra } = value as Record<string, unknown>;
  if (typeof activity !== "object" || activity === null) return false;
  const a = activity as Record<string, unknown>;
  if (!Array.isArray(a.days) || typeof a.totals !== "object" || a.totals === null) return false;
  if (!Array.isArray(trend) || !isProgressMap(statuses)) return false;
  if (typeof extra !== "object" || extra === null) return false;
  const e = extra as Record<string, unknown>;
  return typeof e.completed === "number" && typeof e.started === "number" && typeof e.percentylAnswered === "number";
}
