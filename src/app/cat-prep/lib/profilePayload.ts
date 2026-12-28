// profilePayload — everything the profile page loads, as one copy kept for its next visit (P013)
import type { User } from "firebase/auth";
import { getDocs } from "firebase/firestore";
import { PROFILE_ACTIVITY_API_PATH, PYQ_MOCK_TREND_API_PATH } from "@/constants/routes";
import { USER_CACHE } from "@/constants/userCache";
import type { ProfileActivity } from "../models/profile";
import type { MockTrendPoint } from "../models/analysis";
import { ProgressStatus } from "../models/progress";
import { authedFetch } from "./authedFetch";
import { getAllProgressStatuses } from "./progressStore";
import { practiceProgressCollection } from "./practiceProgressStore";
import { readUserCache } from "./userDataCache";
import { isProgressMap, type ProgressMap } from "./progressMap";

export type ProfileExtra = { completed: number; started: number; percentylAnswered: number };

export type ProfilePayload = {
  activity: ProfileActivity;
  trend: MockTrendPoint[];
  statuses: ProgressMap;
  extra: ProfileExtra;
  /** False when a part failed and read as empty: shown, but never kept for the next visit. */
  complete: boolean;
};

export const NO_ACTIVITY: ProfileActivity = {
  days: [],
  totals: { mocks: 0, daily: 0, practice: 0, questions: 0, activeDays: 0, streak: 0 },
};
export const NO_EXTRA: ProfileExtra = { completed: 0, started: 0, percentylAnswered: 0 };

async function okJson<T>(path: string): Promise<T> {
  const res = await authedFetch(path);
  if (!res.ok) throw new Error(`GET ${path} ${res.status}`);
  return (await res.json()) as T;
}

/**
 * Every part is asked for at once. If one fails and a copy is kept, the load throws, so
 * useSignedInData keeps that copy rather than keeping empty figures from an outage over real
 * ones. With nothing kept, the parts that loaded show and the rest read as empty, as before.
 */
export async function loadProfile(user: User): Promise<ProfilePayload> {
  const [activity, trend, statuses, practiceSnap] = await Promise.allSettled([
    okJson<ProfileActivity>(PROFILE_ACTIVITY_API_PATH),
    okJson<MockTrendPoint[]>(PYQ_MOCK_TREND_API_PATH),
    getAllProgressStatuses(user.uid),
    getDocs(practiceProgressCollection(user.uid)),
  ]);
  const failure = [activity, trend, statuses, practiceSnap].find((part) => part.status === "rejected");
  if (failure && readUserCache(USER_CACHE.profile, user.uid, isProfilePayload)) throw failure.reason;

  const statusMap = statuses.status === "fulfilled" ? statuses.value : {};
  const sv = Object.values(statusMap);
  let percentylAnswered = 0;
  if (practiceSnap.status === "fulfilled") {
    practiceSnap.value.forEach((d) => {
      const data = d.data() as { answers?: Record<string, string> };
      percentylAnswered += Object.keys(data.answers ?? {}).length;
    });
  }
  return {
    activity: activity.status === "fulfilled" ? activity.value : NO_ACTIVITY,
    trend: trend.status === "fulfilled" ? trend.value : [],
    statuses: statusMap,
    extra: {
      completed: sv.filter((s) => s === ProgressStatus.COMPLETED).length,
      started: sv.filter((s) => s === ProgressStatus.IN_PROGRESS).length,
      percentylAnswered,
    },
    complete: failure === undefined,
  };
}

export function isCompleteProfile(profile: ProfilePayload): boolean {
  return profile.complete;
}

export function isProfilePayload(value: unknown): value is ProfilePayload {
  if (typeof value !== "object" || value === null) return false;
  const { activity, trend, statuses, extra, complete } = value as Record<string, unknown>;
  if (complete !== true) return false;
  if (typeof activity !== "object" || activity === null) return false;
  const a = activity as Record<string, unknown>;
  if (!Array.isArray(a.days) || typeof a.totals !== "object" || a.totals === null) return false;
  if (!Array.isArray(trend) || !isProgressMap(statuses)) return false;
  if (typeof extra !== "object" || extra === null) return false;
  const e = extra as Record<string, unknown>;
  return typeof e.completed === "number" && typeof e.started === "number" && typeof e.percentylAnswered === "number";
}
