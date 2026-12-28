// progressMap — syllabus topic statuses by node id, and the guard for a copy of them read back from localStorage (P013)
import { ProgressStatus } from "../models/progress";

export type ProgressMap = Record<number, ProgressStatus>;

export function isProgressStatus(value: unknown): value is ProgressStatus {
  return Object.values(ProgressStatus).includes(value as ProgressStatus);
}

export function isProgressMap(value: unknown): value is ProgressMap {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every(isProgressStatus);
}
