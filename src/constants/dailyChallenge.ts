// dailyChallenge — the daily challenge's subject rotation, start day and time limit
import type { PyqSection } from "@/app/cat-prep/models/pyq";

// One subject a day, in this order. Day 0 is DAILY_CHALLENGE_START.
export const DAILY_ROTATION: readonly PyqSection[] = ["VARC", "DILR", "QA"];

// The first day the challenge picked itself (IST). Changing it shifts every later day's pick.
export const DAILY_CHALLENGE_START = "2026-12-11";

// A product decision, not an environment setting: every day is a 15-minute quiz.
export const DAILY_CHALLENGE_SECONDS = 15 * 60;
