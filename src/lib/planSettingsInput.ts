// planSettingsInput — pure validation of the personal plan's settings, asked one step at a time, and the exam date
import { PLAN_STRATEGIES, type PlanSettings, type PlanStrategy } from "@/app/cat-prep/models/learner";
import { TARGET_PERCENTILE_MAX, TARGET_PERCENTILE_MIN } from "@/constants/plan";
import { LEARNER_TOPICS, getLearnerTopic } from "@/constants/learnerTopics";
import { daysBetween } from "./dateIST";

export type PlanSettingsErrors = Partial<Record<keyof PlanSettings, string>>;

/** A change to the settings: the target, the strategy, the student's own chapters (which imply "custom"), or several. */
export type PlanSettingsPatch = Partial<{ targetPercentile: number; strategy: PlanStrategy; pickedTopics: string[] }>;

/** Known chapter keys only, each once; null when the list is not a list of known keys. Daily topics are always in, so not stored. */
export function cleanPickedTopics(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length > LEARNER_TOPICS.length) return null;
  if (!raw.every((k) => typeof k === "string" && getLearnerTopic(k))) return null;
  return [...new Set(raw as string[])].filter((k) => !getLearnerTopic(k)?.daily);
}

/**
 * CAT has been held on the last Sunday of November for years (2025: 30 Nov, 2026: 29 Nov), so the plan
 * counts down to it instead of asking. An estimate, never presented as the official date.
 */
export function lastSundayOfNovember(year: number): string {
  const d = new Date(Date.UTC(year, 10, 30));
  d.setUTCDate(30 - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

/** The profile's target year when it is still ahead, else the next CAT that is. */
export function examDateFor(today: string, targetYear?: number | null): string {
  const thisYear = Number(today.slice(0, 4));
  for (const year of [targetYear, thisYear, thisYear + 1]) {
    if (!year) continue;
    const date = lastSundayOfNovember(year);
    if (daysBetween(today, date) > 0) return date;
  }
  return lastSundayOfNovember(thisYear + 1);
}

const isStrategy = (v: unknown): v is PlanStrategy => typeof v === "string" && (PLAN_STRATEGIES as readonly string[]).includes(v);

/** Only the fields sent are checked; at least one must be. */
export function parsePlanSettingsPatch(body: unknown): { ok: true; patch: PlanSettingsPatch } | { ok: false; errors: PlanSettingsErrors } {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: PlanSettingsErrors = {};
  const patch: PlanSettingsPatch = {};

  if ("targetPercentile" in b) {
    const percentile = typeof b.targetPercentile === "number" ? b.targetPercentile : Number(b.targetPercentile);
    if (!Number.isFinite(percentile) || percentile < TARGET_PERCENTILE_MIN || percentile > TARGET_PERCENTILE_MAX) {
      errors.targetPercentile = `Enter a percentile between ${TARGET_PERCENTILE_MIN} and ${TARGET_PERCENTILE_MAX}.`;
    } else {
      patch.targetPercentile = Math.round(percentile * 10) / 10;
    }
  }
  if ("strategy" in b) {
    if (isStrategy(b.strategy)) patch.strategy = b.strategy;
    else errors.strategy = "Choose how you want to prepare.";
  }
  if ("pickedTopics" in b) {
    const picked = cleanPickedTopics(b.pickedTopics);
    if (!picked) errors.pickedTopics = "Choose chapters from the list.";
    else if (picked.length === 0) errors.pickedTopics = "Pick at least one chapter.";
    else {
      patch.pickedTopics = picked;
      patch.strategy = "custom";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  if (Object.keys(patch).length === 0) return { ok: false, errors: { targetPercentile: "Enter your target percentile." } };
  return { ok: true, patch };
}
