// progressPath — pure: the path from where the student stood when the plan began to their target, and how far they are off it
import type { ProgressTrack } from "@/app/cat-prep/models/learner";
import { daysBetween } from "./dateIST";

/** Within this many marks of the path counts as on track; estimates move a little week to week. */
const ON_TRACK_MARKS = 2;

/** The path's marks on a date: a straight climb from the start to the target by pathEnd, flat after. */
export function pathMarksOn(date: string, path: Pick<ProgressTrack, "start" | "startMarks" | "pathEnd">, targetMarks: number): number {
  const span = Math.max(1, daysBetween(path.start, path.pathEnd));
  const share = Math.min(1, Math.max(0, daysBetween(path.start, date) / span));
  return Math.round(path.startMarks + Math.max(0, targetMarks - path.startMarks) * share);
}

export function trackStatus(nowMarks: number, expectedNow: number): string {
  const diff = nowMarks - expectedNow;
  if (Math.abs(diff) <= ON_TRACK_MARKS) return "On track";
  return diff > 0 ? `${diff} ahead` : `${-diff} behind`;
}
