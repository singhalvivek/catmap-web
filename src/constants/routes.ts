// routes — the few in-app paths that are repeated across unrelated files

/**
 * Where a practice player sends you when you leave it. All four players had the literal
 * "/cat-prep" here, so finishing a chapter dropped you on the Learn roadmap rather than
 * back on the practice index you picked the chapter from.
 */
export const PRACTICE_INDEX = "/cat-prep/practice";

/** The Daily Dose surface: streak, history and the way into today's challenge. */
export const DAILY_DOSE_PATH = "/cat-prep/daily-dose";

/** Today's daily challenge. */
export const DAILY_CHALLENGE_PATH = "/cat-prep/daily-dose/challenge";

/** The past-papers index; one paper lives at `${PYQ_INDEX}/<paperSlug>`. */
export const PYQ_INDEX = "/cat-prep/pyq";

/** Past-paper questions on one topic, across the years you pick. */
export const PYQ_TOPIC_PRACTICE = "/cat-prep/practice/pyq-by-topic";

/** The syllabus itself. */
export const LEARN_INDEX = "/cat-prep";

export const PRIVACY_PATH = "/privacy";

export const TERMS_PATH = "/terms";

export const PROFILE_PATH = "/cat-prep/profile";

/** The signed-in user's profile details and consents (GET, PUT). */
export const ME_PROFILE_API_PATH = "/api/me/profile";
