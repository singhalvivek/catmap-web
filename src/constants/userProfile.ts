// userProfile — options, consent wording and storage keys for the learner profile and its consents, and the next CAT sitting's year
import { yearMonthIST } from "@/lib/dateIST";

export const USER_PROFILES_COLLECTION = "user_profiles";

export const TARGET_EXAMS = ["CAT", "XAT", "SNAP", "NMAT", "CMAT", "GMAT", "Other"] as const;
export type TargetExam = (typeof TARGET_EXAMS)[number];

export const CURRENT_STATUSES = [
  { value: "college_final", label: "In college — final year" },
  { value: "college", label: "In college — earlier year" },
  { value: "working", label: "Working professional" },
  { value: "full_time_prep", label: "Preparing full-time / gap year" },
  { value: "other", label: "Other" },
] as const;
export type CurrentStatus = (typeof CURRENT_STATUSES)[number]["value"];

/** How many exam years the form offers, starting from the next sitting. */
const TARGET_YEAR_SPAN = 3;
/** CAT sits in late November, so from December the next sitting is next year's. */
const LAST_MONTH_FOR_THIS_YEARS_EXAM = 10;

/** The year of the next CAT sitting: this year's until November ends, then next year's. */
export function upcomingCatYear(now: Date = new Date()): number {
  const { year, month } = yearMonthIST(now);
  return month > LAST_MONTH_FOR_THIS_YEARS_EXAM ? year + 1 : year;
}

/**
 * The years the form offers. `keep` is the year already on the profile: once that sitting
 * has passed it drops out of the window, but it must stay valid, or every later save,
 * including just unticking a consent box, would be refused until the user picks a new year.
 */
export function targetYearOptions(now: Date = new Date(), keep?: number): number[] {
  const first = upcomingCatYear(now);
  const window = Array.from({ length: TARGET_YEAR_SPAN }, (_, i) => first + i);
  return keep !== undefined && !window.includes(keep) ? [keep, ...window] : window;
}

export const CONSENT_CHANNEL = { email: "email", whatsapp: "whatsapp" } as const;
export type ConsentChannel = (typeof CONSENT_CHANNEL)[keyof typeof CONSENT_CHANNEL];

/**
 * Shown under the box's sentence, so the reader knows what ticking gets them. Persuasion
 * only: what they agree to is UPDATES_CONSENT_TEXT.
 */
export const UPDATES_CONSENT_WHY =
  "We only send what helps your prep: new free mocks, CAT registration and result dates, and study plans. No spam, and we never share your details.";

/**
 * The exact sentence next to the one updates box; one decision covers both channels.
 * Stored with every consent change, so we can show what a person agreed to even after the
 * wording on the site changes. How to stop them is on the privacy page and in every email.
 */
export const UPDATES_CONSENT_TEXT = "Send me StudyNaksha updates by email and on WhatsApp.";

export const CONSENT_SOURCE = {
  profileSetup: "profile_setup",
  profilePage: "profile_page",
  /** The unsubscribe link in a Resend broadcast, reported by Resend's webhook. */
  emailUnsubscribe: "email_unsubscribe",
  /** The contact was deleted from the list in Resend's dashboard. */
  emailListRemoved: "email_list_removed",
} as const;
export type ConsentSource = (typeof CONSENT_SOURCE)[keyof typeof CONSENT_SOURCE];

export const NAME_MAX_LENGTH = 80;

export const PROFILE_ACTION = {
  save: "save",
  skip: "skip",
  /** Pushes a save that didn't reach Resend's contact list; changes nothing else. */
  retrySync: "retry_sync",
} as const;
