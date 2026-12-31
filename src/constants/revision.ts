// revision — where the P019 revision notes live on disk, their six content groups, the years they cover, and their anchors

/** Project-relative folder holding `notes/<group>.json` and `concepts/<group>.json`. */
export const REVISION_DIR = "src/app/cat-prep/revision";

/** Every revision JSON file, for output file tracing: routes rendered on demand read them at runtime. */
export const REVISION_FILES_GLOB = `./${REVISION_DIR}/**/*.json`;

export const REVISION_GROUPS = [
  "qa-arithmetic",
  "qa-algebra",
  "qa-numbers-geometry",
  "dilr",
  "varc-rc",
  "varc-va",
] as const;

export const REVISION_NOTES_FOLDER = "notes";
export const REVISION_CONCEPTS_FOLDER = "concepts";

/** The papers the notes were built from, for the "not asked" line on a rule no question uses. */
export const REVISION_FIRST_YEAR = 2019;
export const REVISION_LAST_YEAR = 2025;

/** "Asked in" chips shown before the rest fold behind "+N more". */
export const ASKED_IN_VISIBLE_CHIPS = 6;

/** The notes section's own anchor on a learning page. */
export const REVISION_NOTES_ANCHOR = "revision-notes";
/** The lesson reader's own id, the target of the desktop outline's skip link. */
export const READER_ANCHOR = "subtopic-reader";
/** The lesson list inside the reader. */
export const LESSONS_ANCHOR = "lessons";

/** A rule's anchor is this plus its id; "Concept behind" links land there. */
export const RULE_ANCHOR_PREFIX = "rule-";

/** A rule's formula rides along in "Concept behind" only when it is this short; longer ones are on the notes page. */
export const CONCEPT_FORMULA_MAX_CHARS = 48;
