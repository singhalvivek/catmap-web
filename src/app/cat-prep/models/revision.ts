// revision — short revision notes per syllabus subtopic, and which notes each past-paper question leans on (P019)
import type { PyqSection } from "./pyq";

/** One thing to remember: a rule, shortcut or approach, with a worked example. */
export type RevisionRule = {
  /** Unique across all notes: `<subtopicId>-<kebab-slug>`, e.g. `16-successive-change`. Never reused. */
  id: string;
  /** A few words, shown bold: "Successive change". */
  title: string;
  /** One or two plain sentences. Unicode for maths (×, ÷, ², √, ≤); no TeX here. */
  body: string;
  /** Optional display formula in MathJax TeX, without the $$ delimiters. */
  formula?: string;
  /** One short worked example with the writer's own numbers, never copied from a question. */
  example?: string;
  /** Optional: the usual mistake this rule prevents. */
  trap?: string;
};

/** The revision notes for one learning-page subtopic (an id from cat-prep/data.json). */
export type SubtopicRevision = {
  subtopicId: number;
  /** One line: the single most useful thing to remember for this subtopic. */
  summary: string;
  /** Optional block of the subtopic's key formulas (MathJax TeX, no delimiters), shown before the rules. */
  formulas?: string[];
  rules: RevisionRule[];
  /**
   * Rule ids from other subtopics that matter here too. Shown as links ("Also useful here"),
   * never copied, so each idea lives in one place and collects all its Asked-in questions.
   */
  seeAlso?: string[];
};

/** The note rules a past-paper question leans on: shown as "Concept behind" with its explanation. */
export type QuestionConcept = {
  /** cracku_pyq_questions _id, as the site's PyqQuestion.id. */
  q: string;
  paper: string;
  /** Question number within its section on the paper page (anchor `#q-<section lowercase>-<n>`). */
  n: number;
  section: PyqSection;
  /** One to three RevisionRule ids, most important first. */
  rules: string[];
};

/** One past-paper question a rule was asked in: an "Asked in" chip under the rule. */
export type RuleAskedIn = {
  paper: string;
  year: number;
  slot: number | null;
  section: PyqSection;
  n: number;
};

/** A rule as "Concept behind" shows it under an explanation: enough to recall it, and a link to its notes. */
export type RuleLink = {
  id: string;
  title: string;
  body: string;
  /** Only a short formula; a long one stays on the notes page. */
  formula?: string;
  /** The learning page, at the rule's own anchor. */
  href: string;
};

/** A rule with every question it was asked in, newest first. */
export type RevisionRuleView = RevisionRule & { askedIn: RuleAskedIn[] };

/**
 * A subtopic's notes ready to render: server-rendered on a direct landing, fetched by the reader
 * otherwise. `seeAlso` is resolved to links; an id that names no rule is dropped.
 */
export type SubtopicRevisionView = Omit<SubtopicRevision, "rules" | "seeAlso"> & {
  rules: RevisionRuleView[];
  seeAlso: RuleLink[];
};
