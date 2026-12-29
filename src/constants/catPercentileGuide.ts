// catPercentileGuide — copy for /cat-prep/cat-percentile: how the IIMs turn scaled scores into overall and sectional percentiles
import type { AnchorFaq } from "@/lib/citationAnchor";

export type PercentileGuideSection = {
  /** Anchor, and the key the contents list links to. */
  id: string;
  /** Heading as it appears on the page, phrased as the question people search. */
  title: string;
  /** Short form for the contents list. */
  short: string;
  paragraphs: string[];
  /** A formula shown on its own line, in the figure style. */
  formula?: string;
  /** Numbered steps shown after the paragraphs. */
  steps?: string[];
  /** A smaller closing remark, such as a caveat. */
  note?: string;
};

/** The IIMs' own notes for CAT 2026; every method claim on the page comes from these. */
export const PERCENTILE_SOURCES = [
  {
    label: "IIM CAT 2026: Scaled score and percentile score calculation",
    href: "https://cdn.digialm.com/per/g06/pub/32842/EForms/image/CAT2026/Scaled_Score_Calculation.pdf",
  },
  {
    label: "IIM CAT 2026: Normalisation of CAT scores",
    href: "https://cdn.digialm.com/per/g06/pub/32842/EForms/image/CAT2026/Scoring_and_Equating_Process_26-11-2026.pdf",
  },
  { label: "iimcat.ac.in", href: "https://iimcat.ac.in" },
] as const;

/** The test-taker and topper counts come from press coverage of the result, not from the notes above. */
export const PERCENTILE_SOURCE_NOTE =
  "CAT 2026 test-taker and 100-percentile counts are as reported from the result announcement of 23 December 2026.";

export const PERCENTILE_GUIDE_TITLE = "CAT Percentile Explained: How It Is Calculated";

export const PERCENTILE_GUIDE_DESCRIPTION =
  "How CAT percentile is calculated, from the IIMs' own scoring note: candidates ranked by scaled score, P = (N − r) / N × 100, ties, rounding, overall vs sectional percentile, and what 99 percentile means as a rank.";

export const PERCENTILE_GUIDE_HEADING = "CAT percentile explained";

export const PERCENTILE_GUIDE_INTRO =
  "What your percentile measures, the exact formula the IIMs publish, and how it differs from your scaled score and your marks.";

export const PERCENTILE_ANCHOR_HEADING = "CAT percentile at a glance";

export const PERCENTILE_OVERVIEW =
  "Your CAT percentile is the percentage of all test takers, across the three sessions, who scored the same as or lower than you on scaled score, yourself not counted. The IIMs rank every candidate by scaled score and compute (N − r) / N × 100, rounded to two decimals, separately for each section and the total.";

export const PERCENTILE_TEACHES = [
  "How CAT percentile is calculated",
  "Overall and sectional CAT percentile",
  "CAT percentile vs scaled score",
];

export const PERCENTILE_GUIDE_SECTIONS: PercentileGuideSection[] = [
  {
    id: "what-it-means",
    title: "What does CAT percentile mean?",
    short: "What it means",
    paragraphs: [
      "A percentile is a position, not a mark. It tells you how many test takers you were level with or ahead of, as a share of everyone who sat the exam.",
      "In CAT that comparison is made on scaled scores, and it covers every candidate who appeared in all three sessions together. Candidates who registered but did not appear are not counted.",
      "Read 95 percentile as: about 95% of all test takers scored the same as or lower than you, and about 5% scored higher.",
    ],
  },
  {
    id: "how-calculated",
    title: "How is CAT percentile calculated?",
    short: "The formula",
    paragraphs: [
      "The IIMs publish the method in their percentile score calculation note. It uses two numbers: N, the total number of candidates who appeared for CAT across the morning, afternoon and evening sessions, and r, your rank by scaled score.",
    ],
    formula: "P = (N − r) / N × 100",
    steps: [
      "Count N, every candidate who appeared, across all three sessions.",
      "Rank every candidate by scaled score. Candidates with identical scaled scores get the same rank, and the ranks they share are skipped after them: if exactly two candidates share the top score, both are rank 1 and the next candidate is rank 3.",
      "Compute P = (N − r) / N × 100 for each candidate.",
      "Round P to two decimal places. Any value of 99.995 or more shows as 100, any value from 99.985 up to but not including 99.995 shows as 99.99, and so on.",
    ],
    note: "N − r is exactly the number of other candidates whose scaled score was not higher than yours, which is why the percentile reads as the share of test takers at or below you.",
  },
  {
    id: "worked-example",
    title: "Worked example: from rank to percentile",
    short: "Worked example",
    paragraphs: [
      "This example is hypothetical, with a round number of test takers so the arithmetic is easy to follow. Suppose exactly 2,00,000 candidates appeared, so N = 2,00,000.",
    ],
    steps: [
      "Rank 2,000: (2,00,000 − 2,000) / 2,00,000 × 100 = 99.00 percentile.",
      "Rank 20,000: (2,00,000 − 20,000) / 2,00,000 × 100 = 90.00 percentile.",
      "Rank 10: (2,00,000 − 10) / 2,00,000 × 100 = 99.995, which rounds to 100.",
      "Rank 11: the raw value is 99.9945, which rounds to 99.99.",
      "A tie: 1,199 candidates scored higher and 50 candidates share the next scaled score. All 50 get rank 1,200, so each has (2,00,000 − 1,200) / 2,00,000 × 100 = 99.40 percentile. The next candidate below them is rank 1,250.",
    ],
  },
  {
    id: "99-percentile",
    title: "What does 99 percentile in CAT mean?",
    short: "99 percentile",
    paragraphs: [
      "From the formula, a percentile of 99 needs (N − r) / N to be at least 0.99, which means a rank no worse than about 1% of N. In plain terms, 99 percentile puts you in roughly the top 1% of everyone who appeared.",
      "For scale: about 2.44 lakh candidates appeared for CAT 2026, as reported when the result was announced on 23 December 2026. On that count, 99 percentile meant a rank of about 2,400 or better, in the overall score or in a section.",
      "The rank behind a given percentile changes with the number of test takers, so the same percentile can mean a different rank in a different year.",
    ],
  },
  {
    id: "overall-vs-sectional",
    title: "What is the difference between overall and sectional percentile?",
    short: "Overall vs sectional",
    paragraphs: [
      "CAT reports four percentiles: one each for VARC, DILR and QA, and one overall. The IIMs' note says a similar method is used for all four. Each is computed from its own ranking of all candidates.",
      "Your sectional percentile ranks you by your scaled score in that section alone. Your overall percentile ranks you by your total scaled score, which is the sum of your three sectional scaled scores.",
      "So the overall percentile is not an average of the three sectional percentiles, and it need not lie between them. A candidate who is steady in all three sections can have an overall percentile above each of the sectional ones.",
    ],
  },
  {
    id: "percentile-vs-scaled-score",
    title: "Percentile vs scaled score vs raw score",
    short: "Percentile vs scaled score",
    paragraphs: [
      "Your raw score is the marks you earn from your correct and incorrect answers in each section.",
      "CAT is held in three sessions with three different question papers, so raw scores are normalised before anyone is compared. The IIMs' note says the process adjusts for differences in score distributions across the papers, and then normalises across sections. The result is your scaled score for each section. The total scaled score is the sum of the three, and a sectional scaled score above 100 is rounded down to 100.",
      "Your percentile is then computed from scaled scores, never from raw marks. The scaled score is your adjusted score; the percentile is your position against everyone else. The IIMs report both, for each section and the total, and state that scaled scores are converted into percentiles for shortlisting.",
    ],
  },
  {
    id: "no-score-table",
    title: "How many marks do I need for 99 percentile?",
    short: "Marks for a percentile",
    paragraphs: [
      "There is no fixed answer. A percentile depends on how every other candidate scored that year, on that year's papers, so the marks behind any percentile move from year to year. The IIMs' scoring note gives the method above, not a marks-to-percentile table.",
      "StudyNaksha does not publish a score-vs-percentile table because we have no official data to build one from. A table that guessed would look precise and could be badly wrong.",
    ],
  },
];

export const NORMALISATION_NOTE = {
  before: "The step from raw score to scaled score is explained in ",
  label: "how CAT normalisation works",
  after: ".",
};

export const PERCENTILE_FAQS: AnchorFaq[] = [
  {
    question: "How is CAT percentile calculated?",
    answer:
      "The IIMs count N, every candidate who appeared across all three sessions, rank all of them by scaled score (r), and compute P = (N − r) / N × 100, rounded to two decimals. Candidates with identical scaled scores share a rank. The same method gives the overall percentile and each sectional percentile.",
  },
  {
    question: "What does 99 percentile in CAT mean?",
    answer:
      "It means about 99% of all test takers scored the same as or lower than you on scaled score, so you are in roughly the top 1%. With about 2.44 lakh candidates appearing for CAT 2026, that is a rank of about 2,400 or better.",
  },
  {
    question: "Is CAT percentile the same as percentage?",
    answer:
      "No. A percentage is your share of the maximum marks. A percentile is your position among all test takers. The two can be far apart: a high percentile needs only a scaled score that few candidates beat, not a high share of the marks.",
  },
  {
    question: "Is the overall CAT percentile the average of the sectional percentiles?",
    answer:
      "No. The overall percentile comes from its own ranking of all candidates by total scaled score, the sum of the three sectional scaled scores. It is not an average of the sectional percentiles and need not lie between them.",
  },
  {
    question: "Can someone score 100 percentile in CAT?",
    answer:
      "Yes. Percentiles are rounded to two decimals, and any value of 99.995 or more shows as 100. With about 2.44 lakh test takers that covers roughly the top 12 ranks, and 12 candidates were reported at 100 percentile in CAT 2026.",
  },
  {
    question: "What happens when two CAT candidates have the same scaled score?",
    answer:
      "They get the same rank and therefore the same percentile. The ranks they share are skipped after them: if two candidates tie for the top scaled score, both are rank 1 and the next candidate is rank 3.",
  },
  {
    question: "How many marks are needed for 99 percentile in CAT?",
    answer:
      "There is no fixed number. The marks behind a percentile depend on that year's papers and on how every other candidate scored, and the IIMs publish no marks-to-percentile table. Treat any fixed marks figure as an estimate, not a rule.",
  },
];

export const PERCENTILE_NEXT = {
  heading: "Put it into practice",
  lede: "A percentile only moves when your scaled score moves against everyone else's. The surest way to move it is timed practice on real CAT papers.",
  primary: "Browse past papers",
  secondary: "How to prepare for CAT",
};
