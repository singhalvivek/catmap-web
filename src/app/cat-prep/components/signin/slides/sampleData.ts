// sampleData — the made-up figures the feature slides show, fixed so every render is the same and always tagged as an example (P018)

/** data.json node ids of the three sections, the ids LineBullet and SUBJECT_LINE take. */
export const SECTION = { qa: 2, dilr: 3, varc: 4 } as const;

export type SectionId = (typeof SECTION)[keyof typeof SECTION];

export const SAMPLE_STREAK = 5;

export const SAMPLE_MOCK = {
  /** A real paper's slug, so the percentile comes from the same curve the analysis page uses. */
  paperSlug: "cat-2023-slot-1-question-paper-solved",
  paper: "CAT 2023 Slot 1",
  score: 81,
  maxScore: 198,
  /** In the order the paper sets them. */
  sections: [
    { subjectId: SECTION.varc, accuracy: 78 },
    { subjectId: SECTION.dilr, accuracy: 62 },
    { subjectId: SECTION.qa, accuracy: 70 },
  ],
} as const;

/** Topics done on each line, before and after the demo marks a few. */
export const SAMPLE_SYLLABUS: readonly { subjectId: SectionId; total: number; from: number; to: number }[] = [
  { subjectId: SECTION.qa, total: 24, from: 6, to: 11 },
  { subjectId: SECTION.dilr, total: 16, from: 3, to: 7 },
  { subjectId: SECTION.varc, total: 12, from: 4, to: 8 },
];

export const SAMPLE_ANSWERS: readonly { question: number; subjectId: SectionId; correct: boolean }[] = [
  { question: 4, subjectId: SECTION.qa, correct: true },
  { question: 9, subjectId: SECTION.qa, correct: false },
  { question: 2, subjectId: SECTION.dilr, correct: true },
  { question: 7, subjectId: SECTION.varc, correct: true },
];

/** The profile heatmap's five shades, lvl0 to lvl4 in naksha-daily.css. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

/** Twelve weeks, Sunday first, oldest week first, getting busier towards today. */
export const SAMPLE_ACTIVITY: readonly (readonly HeatLevel[])[] = [
  [0, 1, 0, 0, 1, 0, 0],
  [0, 0, 1, 0, 1, 1, 0],
  [1, 0, 0, 1, 0, 1, 0],
  [0, 1, 1, 0, 1, 2, 0],
  [1, 0, 1, 1, 0, 2, 1],
  [0, 1, 2, 1, 1, 0, 1],
  [1, 1, 0, 2, 1, 2, 1],
  [2, 1, 1, 2, 0, 1, 2],
  [1, 2, 2, 1, 2, 1, 2],
  [2, 1, 3, 2, 1, 2, 2],
  [2, 2, 1, 3, 2, 3, 1],
  [3, 2, 2, 4, 2, 3, 2],
];

export const SAMPLE_ACTIVE_DAYS = SAMPLE_ACTIVITY.flat().filter((level) => level > 0).length;
