// analyticsEvents — GA4 event names and the fixed values their parameters take
export const ANALYTICS_EVENT = {
  signinClicked: "signin_clicked",
  signinCompleted: "signin_completed",
  signinFailed: "signin_failed",
  // The reader closed Google's window: a choice, not an error, so it stays out of signin_failed.
  signinCancelled: "signin_cancelled",
  signedOut: "signed_out",
  signinPromptShown: "signin_prompt_shown",
  signinPromptDismissed: "signin_prompt_dismissed",
  signinScreenShown: "signin_screen_shown",
  practiceAnswerChecked: "practice_answer_checked",
  dailyChallengeLanded: "daily_challenge_landed",
  dailyChallengeResumed: "daily_challenge_resumed",
  pyqMockLanded: "pyq_mock_landed",
  pyqMockResumed: "pyq_mock_resumed",
  revisionNotesPrinted: "revision_notes_printed",
  pyqPaperPrinted: "pyq_paper_printed",
  readerStudyLinkClicked: "reader_study_link_clicked",
  clientError: "client_error",
} as const;

export const SIGN_IN_METHOD = { google: "google" } as const;

// How revision_notes_printed and pyq_paper_printed were reached: the "Print notes" button, or the browser's own print (Ctrl+P, the menu).
export const PRINT_METHOD = { button: "button", browser: "browser" } as const;

// How a sign-in reached Google, reported as `flow`: Firebase's popup, a full-page redirect
// (phones), Google Identity Services (desktop, works past ad blockers), or not at all
// because an app's own browser was detected.
export const SIGN_IN_FLOW = {
  popup: "popup",
  redirect: "redirect",
  gis: "gis",
  inApp: "in_app",
} as const;
export type SignInFlow = (typeof SIGN_IN_FLOW)[keyof typeof SIGN_IN_FLOW];

// Where a sign-in started. The values are what GA4 reports as trigger_location.
export const SIGN_IN_LOCATION = {
  header: "header",
  catPrepGate: "cat_prep_gate",
  dailyChallengeCard: "daily_challenge_card",
  dailyChallengeGate: "daily_challenge_gate",
  dailyChallengeReview: "daily_challenge_review",
  profile: "profile",
  pyqMockGate: "pyq_mock_gate",
  pyqMockReview: "pyq_mock_review",
  pyqAnalysis: "pyq_analysis",
  practiceStrip: "practice_strip",
} as const;
export type SignInLocation = (typeof SIGN_IN_LOCATION)[keyof typeof SIGN_IN_LOCATION];

// How the split sign-in was shown, reported as `surface` on signin_screen_shown: over the page
// after a Sign in button, or as the page itself where the page needs an account.
export const SIGN_IN_SURFACE = { dialog: "dialog", page: "page" } as const;
export type SignInSurface = (typeof SIGN_IN_SURFACE)[keyof typeof SIGN_IN_SURFACE];

// The practice surface an answer was checked on, reported as `feature`.
export const PRACTICE_FEATURE = {
  quant: "quant",
  varc: "varc",
  varcRc: "varc_rc",
  dilr: "dilr",
  pyqTopic: "pyq_topic",
  pyqPaper: "pyq_paper",
  pyqSection: "pyq_section",
} as const;
export type PracticeFeature = (typeof PRACTICE_FEATURE)[keyof typeof PRACTICE_FEATURE];

export const PRACTICE_RESULT = { correct: "correct", wrong: "wrong", ungraded: "ungraded" } as const;

// Which of the lesson reader's study links was followed, reported as `kind` on reader_study_link_clicked.
export const READER_STUDY_LINK = { shortNotes: "short_notes", practice: "practice", pyq: "pyq" } as const;

// Where a subtopic was opened from, reported as `from` on subtopic_clicked.
export const SUBTOPIC_OPENED_FROM = { map: "map", outline: "outline", pager: "pager" } as const;

export const CLIENT_ERROR_KIND = { render: "render", error: "error", rejection: "rejection" } as const;
export type ClientErrorKind = (typeof CLIENT_ERROR_KIND)[keyof typeof CLIENT_ERROR_KIND];
