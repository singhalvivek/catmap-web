// structuredData — constants shared by every JSON-LD builder: the organization's and author's identity, audience level, language and the exam a page is about

export const SCHEMA_CONTEXT = "https://schema.org";

export const ORGANIZATION_NAME = "StudyNaksha";

/** The person who builds and checks the site, named as every page's author (SEO012). */
export const AUTHOR_NAME = "Vivek Agarwal";

/** Fragments that, after the site URL, give the two site-wide nodes a stable `@id`. */
export const ORGANIZATION_ID_FRAGMENT = "organization";
export const WEBSITE_ID_FRAGMENT = "website";
/** After the about page's URL, gives the author's Person node its `@id`. */
export const AUTHOR_ID_FRAGMENT = "author";

export const HOME_CRUMB_NAME = "Home";
export const CAT_PREP_CRUMB_NAME = "CAT Prep";
export const PRACTICE_CRUMB_NAME = "Practice";
export const PYQ_CRUMB_NAME = "Past papers";
export const PYQ_TOPIC_CRUMB_NAME = "Past-paper questions by topic";
/** Each exam's past-papers index and topic picker are pages of their own, so each has its own crumb. */
export const PYQ_HUB_CRUMB_NAME = { CAT: PYQ_CRUMB_NAME, XAT: "XAT papers" } as const;
export const PYQ_TOPIC_PICKER_CRUMB_NAME = { CAT: PYQ_TOPIC_CRUMB_NAME, XAT: "XAT questions by topic" } as const;

export const EDUCATIONAL_LEVEL = "Postgraduate Entrance Exam";

export const SCHEMA_LANGUAGE = "en-IN";

export const EXAM_NAME = "CAT Exam";

/** What a past paper's Quiz node is `about`, by the exam it was set for. */
export const PYQ_EXAM_SCHEMA_NAME = { CAT: EXAM_NAME, XAT: "XAT Exam" } as const;
