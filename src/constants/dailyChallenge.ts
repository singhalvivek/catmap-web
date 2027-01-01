// dailyChallenge — the daily challenge's subject rotation, start day, time limit, pool collection and marking
import type { CatSection } from "@/app/cat-prep/models/pyq";
import { CAT_MARKS } from "@/constants/catFormatHistory";

// One subject a day, in this order. Day 0 is DAILY_CHALLENGE_START.
export const DAILY_ROTATION: readonly CatSection[] = ["VARC", "DILR", "QA"];

// The first day the challenge picked itself (IST). Changing it shifts every later day's pick.
export const DAILY_CHALLENGE_START = "2026-12-11";

// A product decision, not an environment setting: every day is a 15-minute quiz.
export const DAILY_CHALLENGE_SECONDS = 15 * 60;

// Where the picked units live. scripts/build-daily-pool.mjs writes the same collection name (POOL there).
export const DAILY_POOL_COLLECTION = "daily_pool";
export const DAILY_QUIZZES_COLLECTION = "daily_quizzes";

// The current CAT's marking, used for every daily question whatever paper it came from.
export const DAILY_MARKS = CAT_MARKS;
