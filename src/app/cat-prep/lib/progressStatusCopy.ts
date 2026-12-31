// progressStatusCopy — how a subtopic's progress status is styled (a data-state value) and read out (a word)
import { ProgressStatus } from "../models/progress";

/** Status drives a data attribute rather than inline colours, so each surface styles it in one CSS rule. */
export const STATUS_STATE: Record<ProgressStatus, string> = {
  [ProgressStatus.COMPLETED]: "correct",
  [ProgressStatus.IN_PROGRESS]: "caution",
  [ProgressStatus.NOT_STARTED]: "inert",
};

export const STATUS_WORD: Record<ProgressStatus, string> = {
  [ProgressStatus.COMPLETED]: "Done",
  [ProgressStatus.IN_PROGRESS]: "In progress",
  [ProgressStatus.NOT_STARTED]: "Not started",
};
