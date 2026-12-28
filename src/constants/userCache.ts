// userCache — localStorage keys for the signed-in state a page shows before Firebase answers (P013)

/** The last signed-in user, so a return visit knows who it is before Firebase has checked. */
export const SIGNED_IN_USER_KEY = "sn_signed_in_user";

/**
 * Left by an explicit sign-out until the next sign-in, so every tab clears the saved tests it
 * wrote after the signing-out tab cleared them. An expired session leaves none.
 */
export const SIGNED_OUT_KEY = "sn_signed_out";

/** Every per-user cache key starts with this, so signing out can remove them all. */
export const USER_CACHE_PREFIX = "sn_cache_";

/** Bump when a cached shape changes, so an older entry is ignored rather than misread. */
export const USER_CACHE_VERSION = 1;

/** Each signed-in section's cache. */
export const USER_CACHE = {
  streak: "streak",
  /** Questions answered per paper in PYQ mocks. */
  pyqMockCounts: "pyq_mock_counts",
  /** One paper's mock analysis and the trend across mocks, keyed by paper. */
  pyqAnalysis: "pyq_analysis",
  /** Syllabus topic statuses (learning progress). */
  learnProgress: "learn_progress",
  /** Everything the profile page loads. */
  profile: "profile",
} as const;

export type UserCacheName = (typeof USER_CACHE)[keyof typeof USER_CACHE];
