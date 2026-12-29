// catNormalisationGuide — copy for /cat-prep/cat-normalisation, taken from the IIMs' published normalisation and scaled-score notes
import type { CitationAnchorContent } from "@/lib/citationAnchor";
import { CAT_PERCENTILE_PATH, HOW_TO_PREPARE_PATH, PYQ_INDEX } from "@/constants/routes";

export type NormalisationLink = { lead: string; href: string; label: string };

export type NormalisationSection = {
  /** Anchor, and the key the contents list links to. */
  id: string;
  /** Heading as it appears on the page, phrased as the question people search. */
  title: string;
  /** Short form for the contents list. */
  short: string;
  paragraphs: string[];
  /** Numbered steps or bullet points, shown after the paragraphs. */
  points?: string[];
  /** A formula line, set in the mono figure style after the points. */
  formula?: string;
  /** Paragraphs that read after the points and formula. */
  after?: string[];
  related?: NormalisationLink;
};

export const NORMALISATION_TITLE = "How CAT Normalisation Works";

export const NORMALISATION_DESCRIPTION =
  "How the IIMs turn CAT raw marks into scaled scores and percentiles across the three slots: the official formula, what it adjusts for, and what is not published.";

export const NORMALISATION_HEADLINE = "How CAT normalisation works";

export const NORMALISATION_META =
  "How raw marks from three different slots become one set of scaled scores and percentiles, in the IIMs' own steps.";

export const NORMALISATION_CRUMB = "CAT normalisation";

export const NORMALISATION_TEACHES = ["CAT normalisation", "CAT scaled score", "CAT percentile calculation"];

export const NORMALISATION_SOURCE =
  "Source: the IIMs' CAT 2026 notice on normalisation of CAT scores, its Scaled Score Calculation note, and the CAT 2026 Information Bulletin, published on iimcat.ac.in.";

// The answer-first block. Every claim here is in the IIMs' notes; the overview stays within
// the 40 to 60 words an assistant quotes whole.
export const NORMALISATION_ANCHOR: CitationAnchorContent = {
  heading: "CAT normalisation at a glance",
  overview:
    "CAT is held in three sessions, each with a different paper. To compare candidates fairly, the IIMs convert each section's raw marks into a scaled score using that session's mean, standard deviation and top 0.1% average. Sectional scaled scores add up to the total, and percentiles are then calculated across all candidates from every session.",
  links: [
    { href: CAT_PERCENTILE_PATH, label: "CAT percentile explained" },
    { href: PYQ_INDEX, label: "Past papers" },
    { href: HOW_TO_PREPARE_PATH, label: "How to prepare for CAT" },
  ],
  faqs: [
    {
      question: "Is CAT normalised across slots?",
      answer:
        "Yes. CAT is held in three sessions, each with a different test form, and the IIMs normalise every candidate's sectional raw score against their own session's figures before any percentile is calculated. Percentiles are then worked out across all candidates from the three sessions together.",
    },
    {
      question: "How does CAT normalisation work?",
      answer:
        "For each section, the IIMs take the mean plus one standard deviation, and the average of the top 0.1% of raw scores, for each session and for all sessions together. A straight-line formula maps a session's figures onto the overall figures, and every raw score from that session is converted along the same line. A scaled score above 100 is rounded down to 100.",
    },
    {
      question: "What is the difference between raw score and scaled score in CAT?",
      answer:
        "The raw score is the marks you earned in a section under the marking scheme. The scaled score is that raw score after normalisation for your session. The scorecard reports scaled scores for VARC, DILR, QA and the total, with percentiles. The total scaled score is the sum of the three sectional scaled scores.",
    },
    {
      question: "Can my scaled score be lower than my raw score?",
      answer:
        "Yes. Normalisation can move a raw score up or down, depending on how your session's mean, spread and top 0.1% average in that section compare with those of all candidates.",
    },
    {
      question: "How is the CAT percentile calculated?",
      answer:
        "All candidates from the three sessions are ranked by scaled score, with tied candidates sharing a rank. A candidate's percentile is (N − rank) ÷ N × 100, where N is the number of candidates who appeared, rounded to two decimal places; 99.995 and above becomes 100. Sectional and overall percentiles are worked out the same way.",
    },
    {
      question: "Can I calculate my exact CAT percentile from my raw score?",
      answer:
        "No. The scaling formula needs each session's mean, standard deviation and top 0.1% average, and the percentile needs every candidate's scaled score. The IIMs publish neither, so any raw-score-to-percentile table you find online is an estimate.",
    },
    {
      question: "Do IIMs shortlist on scaled score or percentile?",
      answer:
        "The IIMs' notice says scaled scores are converted into percentiles for shortlisting. Beyond that, the CAT information bulletin says each IIM sets its own eligibility criteria, cut-offs and relative weights, and may also use academic record and work experience, so check each institute's admission policy.",
    },
  ],
};

export const NORMALISATION_SECTIONS: NormalisationSection[] = [
  {
    id: "why",
    title: "Why does CAT need normalisation?",
    short: "Why it exists",
    paragraphs: [
      "CAT is a one-day exam held in three sessions. CAT 2026 ran on 29 November 2026 in a morning session (8:30 to 10:30 AM), an afternoon session (12:30 to 2:30 PM) and an evening session (4:30 to 6:30 PM). Each session gets its own test form, so candidates in different sessions answer different questions.",
      "One form can turn out harder than another. The same raw marks earned on a tougher paper are a better performance than on an easier one, so raw marks from different sessions cannot be compared directly.",
      "The IIMs' notice says normalisation is done \"to ensure fairness and equity in comparison of performances of candidates across different test sessions\". It adjusts for differences in the location and spread of the score distributions across forms, and the IIMs describe it as similar to the method used in GATE.",
    ],
  },
  {
    id: "raw-vs-scaled",
    title: "What is the difference between raw score and scaled score in CAT?",
    short: "Raw vs scaled score",
    paragraphs: [
      "Your raw score in a section is the marks you earned there under the CAT marking scheme, before any adjustment. Your scaled score is that raw score after normalisation. The scorecard reports a scaled score for each of VARC, DILR and QA, a total scaled score, and percentiles.",
      "The total scaled score is the sum of the three sectional scaled scores. Each section is scaled on its own, with its own session figures, so the total is not your raw total passed through a single formula.",
      "A scaled score can be higher or lower than the raw score it came from. Which way it moves depends on how your session's scores in that section compare with those of all candidates.",
    ],
  },
  {
    id: "formula",
    title: "How is the CAT scaled score calculated?",
    short: "The official formula",
    paragraphs: [
      "The IIMs publish the method in a Scaled Score Calculation note. They illustrate it with QA and state that the same steps apply to VARC and DILR. For each section:",
    ],
    points: [
      "For each session, find the mean (M) and standard deviation (S) of candidates' raw scores, and add them: G = M + S. The morning session's values are M1, S1 and G1; the afternoon's carry a 2 and the evening's a 3.",
      "Do the same for all candidates in the three sessions together, giving the overall M, S and G.",
      "For each session, find the average raw score of its top 0.1% of candidates: M1(0.1) for the morning session, M2(0.1) and M3(0.1) for the other two.",
      "Find the average raw score of the top 0.1% of all candidates across the three sessions: M(0.1).",
      "Convert the candidate's raw score R with the formula below, using the figures for the session they sat.",
    ],
    formula: "Scaled score = (R − G1) × (M(0.1) − G) ÷ (M1(0.1) − G1) + G",
    after: [
      "That is the formula for a morning candidate. An afternoon candidate uses G2 and M2(0.1) in place of G1 and M1(0.1); an evening candidate uses G3 and M3(0.1).",
      "In plain terms it is a straight-line conversion pinned at two points. A raw score equal to your session's mean plus one standard deviation becomes the overall mean plus one standard deviation. A raw score equal to your session's top 0.1% average becomes the overall top 0.1% average. Every other raw score sits proportionally along the same line.",
      "If the formula gives a sectional scaled score above 100, the note says it is rounded down to 100.",
    ],
  },
  {
    id: "example",
    title: "What does the formula do to a real raw score?",
    short: "A worked illustration",
    paragraphs: [
      "The IIMs do not publish the session means, standard deviations or top 0.1% averages, so the figures below are made up to show how the formula behaves. They are not real CAT numbers.",
    ],
    points: [
      "Suppose the morning session's QA mean is 12 and its standard deviation 8, so G1 = 20, and its top 0.1% average is 52.",
      "Suppose that across all three sessions the QA mean is 13 and the standard deviation 9, so G = 22, and the overall top 0.1% average is 56.",
      "A morning candidate with a raw QA score of 40 then gets (40 − 20) × (56 − 22) ÷ (52 − 20) + 22 = 20 × 34 ÷ 32 + 22 = 43.25.",
    ],
    after: [
      "In this made-up case the morning candidates scored lower than the pool as a whole, so morning raw scores move up. Had the morning session scored higher than the pool, the same arithmetic would move them down.",
    ],
  },
  {
    id: "percentile",
    title: "How are CAT percentiles calculated from scaled scores?",
    short: "From score to percentile",
    paragraphs: [
      "Percentiles come after scaling, and they are worked out across everyone who took CAT, not session by session. The IIMs' note gives these steps:",
    ],
    points: [
      "Count every candidate who appeared, across all three sessions: N.",
      "Rank all candidates by scaled score. Candidates with the same scaled score share a rank, and the next rank skips accordingly: if exactly two candidates tie for the top, both are rank 1 and the next candidate is rank 3.",
      "Work out the percentile for a candidate with rank r as (N − r) ÷ N × 100.",
      "Round it to two decimal places. Anything from 99.995 upwards becomes 100; from 99.985 up to just below 99.995 becomes 99.99, and so on.",
    ],
    after: [
      "The same steps give the sectional percentiles, from sectional scaled scores, and the overall percentile, from the total scaled score. In effect, your percentile is close to the share of all candidates whose scaled score is the same as or lower than yours.",
    ],
    related: {
      lead: "For what a given percentile means in practice, read",
      href: CAT_PERCENTILE_PATH,
      label: "how the CAT percentile works",
    },
  },
  {
    id: "slots",
    title: "Does a tough slot hurt your CAT percentile?",
    short: "Slots and fairness",
    paragraphs: [
      "Normalisation is there to prevent that. Each session is scaled against its own mean, spread and top 0.1% average, so the same raw score is worth more in a session where candidates scored lower overall, and less in one where they scored higher.",
      "Within one session and one section, the order of candidates does not change: a higher raw score still gives a higher scaled score. What can change is how sections combine. Because each section is scaled with its own figures, two candidates from the same session with the same raw total can end up with different total scaled scores.",
      "Methods of this kind rest on each session having a large, broadly comparable group of candidates, so that a difference between sessions' scores reflects the papers rather than the people. The IIMs' note does not discuss this assumption.",
    ],
  },
  {
    id: "not-published",
    title: "What do the IIMs not publish about normalisation?",
    short: "What is not public",
    paragraphs: ["The published notes explain the method. They leave out the following:"],
    points: [
      "The session-wise means, standard deviations and top 0.1% averages that go into the formula. Without them, nobody outside the IIMs can work out an exact scaled score from raw marks.",
      "An official raw-score-to-percentile table. The tables you see online are estimates, not IIM data.",
      "How the \"percentile equivalence\" step works. The notice says that after normalising across sessions, scores are \"further normalised across different sections\" using percentile equivalence, and gives no more detail.",
      "Shortlisting cut-offs. The CAT information bulletin says each IIM sets its own eligibility criteria, academic cut-offs and relative weights, and may also use academic record, work experience and other inputs.",
    ],
    after: [
      "The IIMs publish these notes afresh for each exam. The CAT 2024 and CAT 2026 normalisation notices use the same wording, but check the current year's notes on iimcat.ac.in before relying on any detail.",
    ],
  },
];

export const NORMALISATION_END = {
  heading: "Work on the part you control",
  lede: "Normalisation only reshapes the raw marks you earn. Raising those marks is the part you control, and real past papers are the closest practice to the exam itself.",
  primary: { href: PYQ_INDEX, label: "Browse past papers" },
  secondary: { href: HOW_TO_PREPARE_PATH, label: "How to prepare for CAT" },
};
