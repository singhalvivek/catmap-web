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

/** The guide to how often each CAT topic comes up, counted from the past papers. */
export const SYLLABUS_WEIGHTAGE_PATH = "/cat-prep/syllabus-weightage";

/** The syllabus itself. */
export const LEARN_INDEX = "/cat-prep";

export const HOME_PATH = "/";

/** The step-by-step preparation guide. */
export const HOW_TO_PREPARE_PATH = "/cat-prep/how-to-prepare";

export const PRIVACY_PATH = "/privacy";

export const TERMS_PATH = "/terms";

export const PROFILE_PATH = "/cat-prep/profile";

/** The signed-in user's profile details and consents (GET, PUT). */
export const ME_PROFILE_API_PATH = "/api/me/profile";

/** The personal plan page: today's plan, the goal and every topic's level. */
export const MY_PLAN_PATH = "/cat-prep/plan";

/** The spaced re-try player: questions first answered wrong, back after 1, 3, 7 and 21 days. */
export const PLAN_REVIEW_PATH = "/cat-prep/plan/review";
/** One solved past-paper question or set on a topic, solution open from the start: the plan's worked example. */
export const PLAN_EXAMPLE_PATH = "/cat-prep/plan/example";
export const planExampleHref = (topicKey: string) => `${PLAN_EXAMPLE_PATH}/${topicKey}`;
export const ME_LEARNING_API_PATH = "/api/me/learning";

/** Today's due re-tries (GET) and grading one (POST). */
export const ME_REVIEWS_API_PATH = "/api/me/reviews";

/** Graded practice answers for the personal plan (POST), one as it is checked or many after sign-in. */
export const ME_ANSWERS_API_PATH = "/api/me/answers";

/** The personal plan (GET) and its settings (PUT). */
export const ME_PLAN_API_PATH = "/api/me/plan";
export const PLAN_VIEW_PARAM = "view";
export const PLAN_VIEW_NEXT = "next";
/** Just the next step, for the card on other pages. */
export const ME_PLAN_NEXT_API_PATH = `${ME_PLAN_API_PATH}?${PLAN_VIEW_PARAM}=${PLAN_VIEW_NEXT}`;

/** The signed-in user's own data. Each is called with their ID token, and none takes a uid. */
const PYQ_API_BASE = "/api/pyq";
export const PYQ_PROGRESS_API_PATH = `${PYQ_API_BASE}/progress`;
export const PYQ_MOCK_TREND_API_PATH = `${PYQ_API_BASE}/mock/trend`;
export const PROFILE_ACTIVITY_API_PATH = "/api/profile/activity";
export const DAILY_DOSE_STREAK_API_PATH = "/api/daily-dose/streak";
export const SUBMIT_ATTEMPT_API_PATH = "/api/submit-attempt";
export const DAILY_CHALLENGE_RESULT_API_PATH = "/api/daily-challenge-result";

/** The per-paper mock-test routes of one past paper. */
export const pyqPaperApiPath = (paperSlug: string, action: "result" | "submit" | "analysis") =>
  `${PYQ_API_BASE}/${encodeURIComponent(paperSlug)}/${action}`;
