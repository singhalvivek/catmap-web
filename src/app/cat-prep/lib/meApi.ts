// meApi — browser calls to /api/me/*, carrying the signed-in user's Firebase ID token
import type { User } from "firebase/auth";
import type {
  ProfileSaveRequest,
  ProfileView,
} from "@/app/cat-prep/models/userProfile";
import type { ProfileErrors } from "@/lib/userProfileInput";
import type { ConsentSource } from "@/constants/userProfile";
import { ME_LEARNING_API_PATH, ME_PLAN_API_PATH, ME_PLAN_NEXT_API_PATH, ME_PROFILE_API_PATH } from "@/constants/routes";
import type { LearningMode, MyPlanResponse, NextStep } from "@/app/cat-prep/models/learner";
import type { PlanSettingsErrors, PlanSettingsPatch } from "@/lib/planSettingsInput";
import { bearerHeader } from "./authedFetch";

const HTTP_CONFLICT = 409;

async function authHeaders(user: User): Promise<HeadersInit> {
  return { ...(await bearerHeader(user)), "Content-Type": "application/json" };
}

export async function fetchMyProfile(user: User): Promise<ProfileView> {
  const res = await fetch(ME_PROFILE_API_PATH, { headers: await authHeaders(user) });
  if (!res.ok) throw new Error(`GET ${ME_PROFILE_API_PATH} ${res.status}`);
  return res.json();
}

export type SaveResult =
  | { ok: true; profile: ProfileView }
  /** Consent was changed elsewhere since the form loaded; reload before saving. */
  | { ok: false; conflict: true }
  | { ok: false; conflict: false; errors?: ProfileErrors };

export async function saveMyProfile(
  user: User,
  request: ProfileSaveRequest,
  source?: ConsentSource,
): Promise<SaveResult> {
  const res = await fetch(ME_PROFILE_API_PATH, {
    method: "PUT",
    headers: await authHeaders(user),
    body: JSON.stringify({ ...request, source }),
  });
  if (res.ok) return { ok: true, profile: await res.json() };
  if (res.status === HTTP_CONFLICT) return { ok: false, conflict: true };
  const body = (await res.json().catch(() => ({}))) as { errors?: ProfileErrors };
  return { ok: false, conflict: false, errors: body.errors };
}

export async function fetchMyPlan(user: User): Promise<MyPlanResponse> {
  const res = await fetch(ME_PLAN_API_PATH, { headers: await authHeaders(user) });
  if (!res.ok) throw new Error(`GET ${ME_PLAN_API_PATH} ${res.status}`);
  return res.json();
}

export async function fetchMyNextStep(user: User): Promise<NextStep> {
  const res = await fetch(ME_PLAN_NEXT_API_PATH, { headers: await authHeaders(user) });
  if (!res.ok) throw new Error(`GET ${ME_PLAN_NEXT_API_PATH} ${res.status}`);
  return res.json();
}

export type PlanSaveResult = { ok: true } | { ok: false; errors?: PlanSettingsErrors };

export async function saveMyPlan(user: User, patch: PlanSettingsPatch): Promise<PlanSaveResult> {
  const res = await fetch(ME_PLAN_API_PATH, { method: "PUT", headers: await authHeaders(user), body: JSON.stringify(patch) });
  if (res.ok) return { ok: true };
  const body = (await res.json().catch(() => ({}))) as { errors?: PlanSettingsErrors };
  return { ok: false, errors: body.errors };
}

/** Records that the student learned, already knows, or revised a plan topic. */
export async function saveMyLearning(user: User, topicKey: string, mode: LearningMode): Promise<boolean> {
  const res = await fetch(ME_LEARNING_API_PATH, { method: "POST", headers: await authHeaders(user), body: JSON.stringify({ topicKey, mode }) });
  return res.ok;
}
