// pyq — domain types for scraped CAT previous-year-question papers (cracku_pyq_* collections)

export type PyqSection = "VARC" | "DILR" | "QA";
export type PyqQuestionType = "mcq" | "tita";

export type PyqOption = {
  index: number;
  text: string | null;
  imageUrls: string[];
};

export type PyqComprehension = {
  id: string;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
};

export type PyqQuestion = {
  id: string;
  questionNumber: number;
  section: PyqSection;
  type: PyqQuestionType;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  options: PyqOption[] | null;
  comprehension: PyqComprehension | null;
};

// Flat, per-question shape (mirrors dailyChallenge's Question.comprehension) so this
// same data can feed both the browse player (which groups consecutive same-comprehension
// questions into a split-panel block as a presentation-only concern) and the mock-test
// transform (which wants a flat list) without one having to undo the other's grouping.
export type PyqSectionQuestions = {
  name: PyqSection;
  questions: PyqQuestion[];
};

export type PyqPaper = {
  paperSlug: string;
  examYear: number;
  examSlot: number | null;
  sections: PyqSectionQuestions[];
};

export type PyqExplanation = {
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
};

// A question with its answer key attached. Only ever built for the paper reader —
// the mock test reads the answer-free PyqPaper shape, so a solution cannot reach it
// by accident.
export type PyqSolvedQuestion = PyqQuestion & {
  correctOptionIndex: number | null;
  correctAnswer: string | null;
  explanation: PyqExplanation;
};

export type PyqSolvedPaper = {
  paperSlug: string;
  examYear: number;
  examSlot: number | null;
  sections: { name: PyqSection; questions: PyqSolvedQuestion[] }[];
};

// One paper's share of a topic set: only its questions on that topic, in paper order.
export type PyqTopicPaper = {
  paperSlug: string;
  examYear: number;
  examSlot: number | null;
  questions: PyqSolvedQuestion[];
};

/** Where a past-paper question sits and how it is tagged, without its content: enough to choose questions on a topic. */
export type PyqQuestionPlace = {
  id: string;
  paperSlug: string;
  examYear: number;
  section: PyqSection;
  type: PyqQuestionType;
  questionNumber: number;
  /** The passage or DILR set it shares with its neighbours; null for a single question. */
  comprehensionId: string | null;
  tagSlugs: string[];
  /** Whether it has an explanation, in words or pictures. */
  explained: boolean;
};

/** Topic slug → paper slug → how many of that paper's questions are on the topic. */
export type PyqTopicPaperCounts = Record<string, Record<string, number>>;

/** Topic slug → exam year → how many of that year's questions are on the topic. */
export type PyqTopicCounts = Record<string, Record<number, number>>;

export type PyqPaperSummary = {
  paperSlug: string;
  examYear: number;
  examSlot: number | null;
  sectionCounts: Partial<Record<PyqSection, number>>;
};
