// topicWeightage — how many CAT questions of the latest three exam years carry each syllabus node's topic tags
//
// Counted once from the past-paper question tags (9 papers, 2023 to 2025) and kept by hand: when a newer
// exam year joins the archive, citationAnchor.test.ts fails until this is recounted. Keys are data.json node ids.
// Nodes with no clean one-to-one tag (Modern Maths, Critical Reasoning, Functions, Probability, the chart subtopics)
// are absent on purpose.

export type NodeWeightage = {
  section: "QA" | "DILR" | "VARC";
  /** Shown instead of the node title where the tag is broader than the node. */
  label?: string;
  questions: number;
};

export const WEIGHTAGE_YEARS: readonly number[] = [2023,2024,2025];
export const WEIGHTAGE_PAPERS = 9;
export const SECTION_QUESTIONS: Record<NodeWeightage["section"], number> = { QA: 198, DILR: 192, VARC: 216 };

export const NODE_WEIGHTAGE: Record<number, NodeWeightage> = {
  5: { section: "QA", questions: 79 }, // Algebra
  6: { section: "QA", questions: 70 }, // Arithmetic
  7: { section: "QA", questions: 21 }, // Number System
  8: { section: "QA", questions: 25 }, // Geometry
  10: { section: "QA", questions: 8 }, // Linear Equations
  11: { section: "QA", questions: 14 }, // Quadratic Equations
  13: { section: "QA", questions: 14 }, // Logarithm
  16: { section: "QA", questions: 8 }, // Percentages
  17: { section: "QA", questions: 19 }, // Ratio and Proportion
  18: { section: "QA", questions: 11 }, // Profit and Loss
  19: { section: "QA", questions: 8 }, // Interest
  20: { section: "QA", questions: 16 }, // Mixtures and Allegations
  21: { section: "QA", questions: 11 }, // Work Rate and Time
  22: { section: "QA", questions: 12 }, // Distance, Time and Speed
  32: { section: "QA", questions: 3 }, // Coordinate Geometry
  35: { section: "QA", questions: 16 }, // Arithmetic and Geometric Progression
  38: { section: "DILR", questions: 94 }, // Logical Reasoning
  39: { section: "DILR", questions: 79 }, // Data Interpretation
  40: { section: "DILR", questions: 0 }, // Venn Diagrams
  41: { section: "DILR", questions: 18 }, // Arrangements
  43: { section: "DILR", questions: 9 }, // Games and Tournaments
  44: { section: "DILR", questions: 5 }, // Maps and Networks
  45: { section: "DILR", questions: 35 }, // Puzzles
  46: { section: "DILR", questions: 28 }, // Tables
  51: { section: "DILR", questions: 0 }, // Venn Diagrams
  52: { section: "QA", questions: 6 }, // Averages
  54: { section: "VARC", label: "Verbal Ability", questions: 72 }, // Paragraphs
  55: { section: "VARC", questions: 144 }, // Reading Comprehension
  60: { section: "VARC", questions: 21 }, // Para Summary
  63: { section: "VARC", questions: 18 }, // Para Odd One Out
};
