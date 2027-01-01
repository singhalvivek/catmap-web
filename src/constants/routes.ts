// routes — the few in-app paths that are repeated across unrelated files
import type { PyqExam } from "@/app/cat-prep/models/pyq";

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
/** XAT's past-papers index. Its papers still live under PYQ_INDEX, as `xat-<year>-…` slugs. */
export const XAT_PYQ_INDEX = "/cat-prep/xat-pyq";
/** Each exam's past-papers index: CAT and XAT have a page each. */
export const PYQ_HUB_PATH: Record<PyqExam, string> = { CAT: PYQ_INDEX, XAT: XAT_PYQ_INDEX };
export const pyqPaperPath = (paperSlug: string) => `${PYQ_INDEX}/${paperSlug}`;
/** One section of a slot paper; `sectionSlug` is from PYQ_SECTION_PAGES. */
export const pyqSectionPath = (paperSlug: string, sectionSlug: string) => `${pyqPaperPath(paperSlug)}/${sectionSlug}`;
/** The paper laid out for printing or saving as a PDF. Not indexed. */
export const pyqPaperPrintPath = (paperSlug: string) => `${pyqPaperPath(paperSlug)}/print`;
export const pyqPaperMockPath = (paperSlug: string) => `${pyqPaperPath(paperSlug)}/mock`;

/** A paper page's question anchors start with this (`q-qa-12`); a page holding several papers passes its own. */
export const PYQ_QUESTION_ANCHOR_PREFIX = "q";

/** Past-paper questions on one topic, across the years you pick. */
export const PYQ_TOPIC_PRACTICE = "/cat-prep/practice/pyq-by-topic";
/** XAT's topic picker. XAT topic pages still live under PYQ_TOPIC_PRACTICE, as `xat-…` slugs. */
export const XAT_PYQ_TOPIC_PRACTICE = "/cat-prep/practice/xat-pyq-by-topic";
/** Each exam's topic picker: CAT and XAT have a page each. */
export const PYQ_TOPIC_PICKER_PATH: Record<PyqExam, string> = { CAT: PYQ_TOPIC_PRACTICE, XAT: XAT_PYQ_TOPIC_PRACTICE };

/** The segment before a topic page's number: `${PYQ_TOPIC_PRACTICE}/<topicSlug>/page/2`. */
export const PYQ_TOPIC_PAGE_SEGMENT = "page";

/** One topic's own page of every past-paper question on it; the first page has no number. */
export const pyqTopicPagePath = (topicSlug: string, pageIndex = 0) =>
  pageIndex > 0
    ? `${PYQ_TOPIC_PRACTICE}/${topicSlug}/${PYQ_TOPIC_PAGE_SEGMENT}/${pageIndex + 1}`
    : `${PYQ_TOPIC_PRACTICE}/${topicSlug}`;

/** The guide to how often each CAT topic comes up, counted from the past papers. */
export const SYLLABUS_WEIGHTAGE_PATH = "/cat-prep/syllabus-weightage";

/** The syllabus itself. */
export const LEARN_INDEX = "/cat-prep";

export const HOME_PATH = "/";

/** The step-by-step preparation guide. */
export const HOW_TO_PREPARE_PATH = "/cat-prep/how-to-prepare";
/** SEO010 explainers: how CAT normalises scores across slots, and how its percentile is computed. */
export const CAT_NORMALISATION_PATH = "/cat-prep/cat-normalisation";
export const CAT_PERCENTILE_PATH = "/cat-prep/cat-percentile";

/** Who builds and checks StudyNaksha; the author URL in every page's JSON-LD. */
export const ABOUT_PATH = "/about";

export const PRIVACY_PATH = "/privacy";

export const TERMS_PATH = "/terms";

export const PROFILE_PATH = "/cat-prep/profile";

/** The signed-in user's profile details and consents (GET, PUT). */
export const ME_PROFILE_API_PATH = "/api/me/profile";

/** One subtopic's revision notes as JSON, prerendered for the lesson reader to fetch. */
export const REVISION_API_BASE = "/api/revision";
export const revisionNotesApiPath = (subtopicId: number) => `${REVISION_API_BASE}/${subtopicId}`;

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
