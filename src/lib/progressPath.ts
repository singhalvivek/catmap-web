// progressPath — pure: the path from where the student stood when the plan began to their target, and how far they are off it
import type { ProgressTrack } from "@/app/cat-prep/models/learner";
import { daysBetween } from "./dateIST";

/** Within this many marks of the path counts as on track; estimates move a little week to week. */
const ON_TRACK_MARKS = 2;
/** Before a week has passed the path and "now" start together, so "On track" would be true by construction. */
const TRACK_AFTER_DAYS = 7;
export const JUST_STARTED = "Just started";
export const ABOVE_TARGET = "At or above your target";

/** The path's marks on a date: a straight climb from the start to the target by pathEnd, flat after. */
export function pathMarksOn(date: string, path: Pick<ProgressTrack, "start" | "startMarks" | "pathEnd">, targetMarks: number): number {
  const span = Math.max(1, daysBetween(path.start, path.pathEnd));
  const share = Math.min(1, Math.max(0, daysBetween(path.start, date) / span));
  return Math.round(path.startMarks + Math.max(0, targetMarks - path.startMarks) * share);
}

export function trackStatus(nowMarks: number, progress: Pick<ProgressTrack, "start" | "history" | "expectedNow">, targetMarks: number): string {
  if (nowMarks >= targetMarks) return ABOVE_TARGET;
  const today = progress.history[progress.history.length - 1]?.date ?? progress.start;
  if (daysBetween(progress.start, today) < TRACK_AFTER_DAYS) return JUST_STARTED;
  const diff = nowMarks - progress.expectedNow;
  if (Math.abs(diff) <= ON_TRACK_MARKS) return "On track";
  return diff > 0 ? `${diff} ahead` : `${-diff} behind`;
}
