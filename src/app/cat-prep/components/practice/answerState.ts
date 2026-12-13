// answerState — where one practice question stands, from the saved answer and the recorded key
import { NO_ANSWER_SENTINEL } from "@/app/cat-prep/lib/practiceProgressStore";
import type { PillState } from "./PracticePalette";

export type AnswerState = Exclude<PillState, "current">;

export function answerState(given: string | undefined, key: string | undefined): AnswerState {
  // A question we could never grade counts as attempted, not as wrong.
  if (key === NO_ANSWER_SENTINEL) return given ? "answered" : "unanswered";
  if (key && given) return given === key ? "correct" : "wrong";
  if (given) return "answered";
  return "unanswered";
}
