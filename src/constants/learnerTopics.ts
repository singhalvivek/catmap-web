// learnerTopics — the one topic list the personal plan works in, and how each question bank's questions map onto it
//
// Built on the past-paper catalogue (pyqTopics) so a topic's exam weight can be counted from real CAT
// questions. Each PYQ subtopic is a learner topic; a question carrying only a group's umbrella tag (plain
// triangles and circles carry only "geometry") falls into that group's catch-all topic. Practice chapters
// are mapped by hand onto the nearest learner topic.

import type { PyqSection } from "@/app/cat-prep/models/pyq";

export type LearnerTopic = {
  key: string;
  name: string;
  section: PyqSection;
  group: string;
  /** Hours to take this topic from weak to reliable for a typical student; a starting estimate, to be learned from our own logs. */
  baseHours: number;
  /** Keys that should be reliable before this one is drilled. */
  prerequisites?: string[];
  /** Read daily whatever the strategy: reading only improves with daily practice. */
  daily?: boolean;
  /** A chapter others build on: in the suggested chapters by default (the student can untick it). */
  foundation?: boolean;
};

export const LEARNER_TOPICS: LearnerTopic[] = [
  { key: "percentages", name: "Percentages", section: "QA", group: "Arithmetic", baseHours: 6, foundation: true },
  { key: "profit-and-loss", name: "Profit & Loss", section: "QA", group: "Arithmetic", baseHours: 6, prerequisites: ["percentages"] },
  { key: "interest", name: "Simple & Compound Interest", section: "QA", group: "Arithmetic", baseHours: 4, prerequisites: ["percentages"] },
  { key: "averages", name: "Averages", section: "QA", group: "Arithmetic", baseHours: 4, foundation: true },
  { key: "ratio-and-proportion", name: "Ratio & Proportion", section: "QA", group: "Arithmetic", baseHours: 6, foundation: true },
  { key: "mixtures-and-alligations", name: "Mixtures & Alligations", section: "QA", group: "Arithmetic", baseHours: 5, prerequisites: ["ratio-and-proportion", "averages"] },
  { key: "time-and-work", name: "Time & Work", section: "QA", group: "Arithmetic", baseHours: 6, prerequisites: ["ratio-and-proportion"] },
  { key: "time-speed-distance", name: "Time, Speed & Distance", section: "QA", group: "Arithmetic", baseHours: 10, prerequisites: ["ratio-and-proportion"] },
  { key: "arithmetic-other", name: "Other Arithmetic", section: "QA", group: "Arithmetic", baseHours: 6 },

  { key: "linear-equations", name: "Linear Equations", section: "QA", group: "Algebra", baseHours: 5, foundation: true },
  { key: "quadratic-equations", name: "Quadratic Equations", section: "QA", group: "Algebra", baseHours: 7, prerequisites: ["linear-equations"] },
  { key: "functions-and-graphs", name: "Functions, Graphs & Statistics", section: "QA", group: "Algebra", baseHours: 10 },
  { key: "logarithms", name: "Logarithms, Surds & Indices", section: "QA", group: "Algebra", baseHours: 6 },
  { key: "progressions", name: "Progressions & Series", section: "QA", group: "Algebra", baseHours: 7 },
  { key: "algebra-other", name: "Inequalities & other Algebra", section: "QA", group: "Algebra", baseHours: 8, prerequisites: ["linear-equations"] },

  { key: "plane-geometry", name: "Plane Geometry", section: "QA", group: "Geometry", baseHours: 14, foundation: true },
  { key: "coordinate-geometry", name: "Coordinate Geometry", section: "QA", group: "Geometry", baseHours: 6, prerequisites: ["plane-geometry"] },
  { key: "mensuration", name: "Mensuration", section: "QA", group: "Geometry", baseHours: 6, prerequisites: ["plane-geometry"] },

  { key: "number-system", name: "Number System", section: "QA", group: "Number System", baseHours: 12 },

  { key: "probability-and-combinatorics", name: "Probability & Combinatorics", section: "QA", group: "Modern Math", baseHours: 12 },
  { key: "venn-diagrams", name: "Set Theory & Venn Diagrams", section: "QA", group: "Modern Math", baseHours: 4 },

  { key: "puzzles", name: "Puzzles", section: "DILR", group: "Logical Reasoning", baseHours: 12 },
  { key: "arrangements", name: "Arrangements", section: "DILR", group: "Logical Reasoning", baseHours: 10 },
  { key: "games-and-tournaments", name: "Games & Tournaments", section: "DILR", group: "Logical Reasoning", baseHours: 8 },
  { key: "selection-with-conditions", name: "Selection with Conditions", section: "DILR", group: "Logical Reasoning", baseHours: 6 },
  { key: "routes-and-networks", name: "Routes & Networks", section: "DILR", group: "Logical Reasoning", baseHours: 6 },
  { key: "quant-based-lr", name: "Quant-based LR", section: "DILR", group: "Logical Reasoning", baseHours: 8 },
  { key: "tables", name: "Tables", section: "DILR", group: "Data Interpretation", baseHours: 8 },
  { key: "charts", name: "Charts", section: "DILR", group: "Data Interpretation", baseHours: 8 },
  { key: "special-charts", name: "Special Charts", section: "DILR", group: "Data Interpretation", baseHours: 6 },
  { key: "di-venn-diagrams", name: "Venn Diagrams (DI)", section: "DILR", group: "Data Interpretation", baseHours: 5 },
  { key: "quant-based-di", name: "Quant-based DI", section: "DILR", group: "Data Interpretation", baseHours: 8 },
  { key: "di-basics", name: "DI Basics", section: "DILR", group: "Data Interpretation", baseHours: 4 },

  { key: "reading-comprehension", name: "Reading Comprehension", section: "VARC", group: "Reading Comprehension", baseHours: 40, daily: true },
  { key: "para-summary", name: "Para Summary", section: "VARC", group: "Verbal Ability", baseHours: 6 },
  { key: "para-jumbles", name: "Para Jumbles", section: "VARC", group: "Verbal Ability", baseHours: 8 },
  { key: "odd-one-out", name: "Odd One Out", section: "VARC", group: "Verbal Ability", baseHours: 5 },
  { key: "sentence-placement", name: "Sentence Placement", section: "VARC", group: "Verbal Ability", baseHours: 5 },
];

const BY_KEY = new Map(LEARNER_TOPICS.map((t) => [t.key, t]));

export function getLearnerTopic(key: string): LearnerTopic | undefined {
  return BY_KEY.get(key);
}

/**
 * The catch-all learner topic for a PYQ group's umbrella slug, for a question carrying the umbrella tag
 * and none of its subtopics'. Modern Math's umbrella is the union of its two subtopics, and every Verbal
 * Ability question is claimed by a type-split subtopic, so neither needs one.
 */
export const UMBRELLA_TOPIC: Record<string, string> = {
  arithmetic: "arithmetic-other",
  algebra: "algebra-other",
  geometry: "plane-geometry",
};

/** Catalogue umbrellas that are just the union of their subtopics, so they never become a learner topic. */
export const UNION_UMBRELLAS = ["modern-math", "verbal-ability"];

/** Practice chapter (storage-key form) → learner topic. Keys are `<section>/<chapterSlug>`. */
export const PRACTICE_CHAPTER_TOPIC: Record<string, string> = {
  "quant/averages": "averages",
  "quant/interest": "interest",
  "quant/mixtures-alligations": "mixtures-and-alligations",
  "quant/percentages": "percentages",
  "quant/pipes-trains-boats": "time-speed-distance",
  "quant/profit-loss": "profit-and-loss",
  "quant/races": "time-speed-distance",
  "quant/ratio-proportion-variation": "ratio-and-proportion",
  "quant/time-work": "time-and-work",
  "quant/time-speed-distance": "time-speed-distance",
  "quant/functions": "functions-and-graphs",
  "quant/inequalities": "algebra-other",
  "quant/linear-quadratic-equations": "quadratic-equations",
  "quant/logarithms": "logarithms",
  "quant/maxima-minima": "algebra-other",
  "quant/progressions": "progressions",
  "quant/coordinate-geometry": "coordinate-geometry",
  "quant/geometry": "plane-geometry",
  "quant/permutations-combinations": "probability-and-combinatorics",
  "quant/probability": "probability-and-combinatorics",
  "quant/set-theory": "venn-diagrams",
  "quant/number-system": "number-system",
  "dilr/arrangements": "arrangements",
  "dilr/bar-graphs": "charts",
  "varc/reading-comprehensions": "reading-comprehension",
  "varc/odd-one-out": "odd-one-out",
  "varc/para-jumbles": "para-jumbles",
  "varc/para-summary": "para-summary",
};

/**
 * Practice chapters that also drill a second topic, which has no chapter of its own: the chapter becomes that
 * topic's practice link, and its answers move the topic at a lower weight (the chapter mixes both).
 */
export const PRACTICE_CHAPTER_ALSO: Record<string, string[]> = {
  "quant/linear-quadratic-equations": ["linear-equations"],
  "quant/geometry": ["mensuration"],
};

/**
 * Practice chapters the plan does not send students to, because their import is incomplete. Odd One Out shows four
 * of each question's five sentences, so a fifth of its questions have no answer among the options (content-audit).
 * Their topics are practised on past-paper questions instead until the chapter is re-imported.
 */
export const INCOMPLETE_PRACTICE_CHAPTERS: readonly string[] = ["varc/odd-one-out"];
