// topicWeightage — how many CAT questions of the latest three exam years carry each syllabus node's topic tags
//
// Counted once from the past-paper question tags (9 papers, 2024 to 2026) and kept by hand: when a newer
// exam year joins the archive, citationAnchor.test.ts fails until this is recounted. Keys are data.json node ids.
// Nodes with no clean one-to-one tag (Modern Maths, Critical Reasoning, Functions, Probability, the chart subtopics)
// are absent on purpose.

export type NodeWeightage = {
  section: "QA" | "DILR" | "VARC";
  /** Shown instead of the node title where the tag is broader than the node. */
  label?: string;
  questions: number;
};

export const WEIGHTAGE_YEARS: readonly number[] = [2024,2025,2026];
export const WEIGHTAGE_PAPERS = 9;
export const SECTION_QUESTIONS: Record<NodeWeightage["section"], number> = { QA: 198, DILR: 198, VARC: 216 };

export const NODE_WEIGHTAGE: Record<number, NodeWeightage> = {
  5: { section: "QA", questions: 79 }, // Algebra
  6: { section: "QA", questions: 72 }, // Arithmetic
  7: { section: "QA", questions: 18 }, // Number System
  8: { section: "QA", questions: 27 }, // Geometry
  10: { section: "QA", questions: 10 }, // Linear Equations
  11: { section: "QA", questions: 20 }, // Quadratic Equations
  13: { section: "QA", questions: 17 }, // Logarithm
  16: { section: "QA", questions: 11 }, // Percentages
  17: { section: "QA", questions: 25 }, // Ratio and Proportion
  18: { section: "QA", questions: 9 }, // Profit and Loss
  19: { section: "QA", questions: 8 }, // Interest
  20: { section: "QA", questions: 18 }, // Mixtures and Allegations
  21: { section: "QA", questions: 11 }, // Work Rate and Time
  22: { section: "QA", questions: 10 }, // Distance, Time and Speed
  32: { section: "QA", questions: 3 }, // Coordinate Geometry
  35: { section: "QA", questions: 14 }, // Arithmetic and Geometric Progression
  38: { section: "DILR", questions: 96 }, // Logical Reasoning
  39: { section: "DILR", questions: 63 }, // Data Interpretation
  40: { section: "DILR", questions: 0 }, // Venn Diagrams
  41: { section: "DILR", questions: 13 }, // Arrangements
  43: { section: "DILR", questions: 17 }, // Games and Tournaments
  44: { section: "DILR", questions: 10 }, // Maps and Networks
  45: { section: "DILR", questions: 25 }, // Puzzles
  46: { section: "DILR", questions: 8 }, // Tables
  51: { section: "DILR", questions: 0 }, // Venn Diagrams
  52: { section: "QA", questions: 8 }, // Averages
  54: { section: "VARC", label: "Verbal Ability", questions: 63 }, // Paragraphs
  55: { section: "VARC", questions: 144 }, // Reading Comprehension
  60: { section: "VARC", questions: 21 }, // Para Summary
  63: { section: "VARC", questions: 12 }, // Para Odd One Out
};

/**
 * The syllabus node each PYQ topic stands for, by PYQ topic slug, for the topics whose tags line up with one
 * node in NODE_WEIGHTAGE. Topics left out (Modern Math, Functions, the chart topics, Selection with Conditions,
 * Quant-based sets) have no node of their own and are linked to their practice selection instead.
 */
export const PYQ_TOPIC_NODE: Record<string, number> = {
  algebra: 5,
  arithmetic: 6,
  "number-system": 7,
  geometry: 8,
  "linear-equations": 10,
  "quadratic-equations": 11,
  logarithms: 13,
  percentages: 16,
  "ratio-and-proportion": 17,
  "profit-and-loss": 18,
  interest: 19,
  "mixtures-and-alligations": 20,
  "time-and-work": 21,
  "time-speed-distance": 22,
  "coordinate-geometry": 32,
  progressions: 35,
  puzzles: 45,
  arrangements: 41,
  "games-and-tournaments": 43,
  "routes-and-networks": 44,
  tables: 46,
  averages: 52,
  "verbal-ability": 54,
  "reading-comprehension": 55,
  "para-summary": 60,
  "odd-one-out": 63,
};
