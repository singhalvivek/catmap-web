// catFormatHistory — how the CAT format changed from 2008 on, why 2009–2016 have no papers, and today's marking; copy for PyqFormatHistory and the paper facts

import { PYQ_LATEST_YEAR } from "@/constants/pyqPapers";

/** The current CAT's marking: +3 right, −1 wrong MCQ, nothing off for a wrong TITA. The PYQ mock grades with it too. */
export const CAT_MARKS = { correct: 3, wrongMcq: -1, wrongTita: 0 } as const;

export type CatFormatEra = {
  from: number;
  to: number;
  questions: number;
  minutes: number;
  /** Said after the minutes, e.g. a tutorial that came before the timed test. */
  durationNote?: string;
  sectionCount: number;
  sections: string;
  notes: string;
  /**
   * False for the years the IIMs never published. True rows link to every paper of theirs in
   * PYQ_PAPERS, so a row needs no slug list of its own.
   */
  papersReleased: boolean;
};

export type CatFormatFaq = { question: string; answer: string };

/**
 * Question and section counts for the years we host are counted from our own papers; the rest
 * follow news reports and convenor announcements of the time. Details the sources disagree on
 * (section names in 2009–2010, the marking scheme before 2015) are left out on purpose.
 */
export const CAT_FORMAT_ERAS: CatFormatEra[] = [
  {
    from: 2008,
    to: 2008,
    questions: 90,
    minutes: 150,
    sectionCount: 3,
    sections: "VA & RC 40 · DI & LR 25 · Quant 25",
    notes:
      "Paper-based, on one day. +4 for a right answer, −1 for a wrong one. The last CAT whose paper became public before 2017.",
    papersReleased: true,
  },
  {
    from: 2009,
    to: 2010,
    questions: 60,
    minutes: 135,
    durationNote: "plus a 15-minute tutorial",
    sectionCount: 3,
    sections: "Three sections of 20",
    notes:
      "First computer-based CAT, run by Prometric over a testing window (10 days in 2009, 20 in 2010) with many question sets.",
    papersReleased: false,
  },
  {
    from: 2011,
    to: 2013,
    questions: 60,
    minutes: 140,
    sectionCount: 2,
    sections: "Quant & DI 30 · Verbal & LR 30",
    notes: "70 minutes per section, with no going back to the first. Still computer-based over several days.",
    papersReleased: false,
  },
  {
    from: 2014,
    to: 2014,
    questions: 100,
    minutes: 170,
    sectionCount: 2,
    sections: "Quant & DI 50 · Verbal & LR 50",
    notes: "TCS took over the test, held on 16 and 22 November in four sessions. No time limit per section.",
    papersReleased: false,
  },
  {
    from: 2015,
    to: 2016,
    questions: 100,
    minutes: 180,
    sectionCount: 3,
    sections: "VARC 34 · DILR 32 · QA 34",
    notes:
      "A fixed 60 minutes per section. Type-in-the-answer (TITA) questions with no negative marking, and an on-screen calculator, both from 2015.",
    papersReleased: false,
  },
  {
    from: 2017,
    to: 2019,
    questions: 100,
    minutes: 180,
    sectionCount: 3,
    sections: "VARC 34 · DILR 32 · QA 34",
    notes: "Same format, two slots a year. From 2017 the IIMs publish every slot's paper with its answer key.",
    papersReleased: true,
  },
  {
    from: 2020,
    to: 2020,
    questions: 76,
    minutes: 120,
    sectionCount: 3,
    sections: "VARC 26 · DILR 24 · QA 26",
    notes: "Shortened during COVID-19 to 40 minutes per section, in three slots instead of two.",
    papersReleased: true,
  },
  {
    from: 2021,
    to: 2023,
    questions: 66,
    minutes: 120,
    sectionCount: 3,
    sections: "VARC 24 · DILR 20 · QA 22",
    notes: "40 minutes per section, three slots.",
    papersReleased: true,
  },
  {
    from: 2024,
    to: 2025,
    questions: 68,
    minutes: 120,
    sectionCount: 3,
    sections: "VARC 24 · DILR 22 · QA 22",
    notes: "Two more DILR questions; still 40 minutes per section, three slots.",
    papersReleased: true,
  },
];

/** The era a year's paper belongs to, or undefined for the years before 2008 that the table does not cover. */
export function catFormatEraFor(year: number): CatFormatEra | undefined {
  return CAT_FORMAT_ERAS.find((era) => year >= era.from && year <= era.to);
}

export function catFormatYearsLabel(era: { from: number; to: number }): string {
  return era.from === era.to ? String(era.from) : `${era.from}–${era.to}`;
}

const FIRST_ERA = CAT_FORMAT_ERAS[0];
const LAST_ERA = CAT_FORMAT_ERAS[CAT_FORMAT_ERAS.length - 1];

/** The first year of the current three sections: the year after the last era with a different split. */
const LAST_OTHER_SPLIT = CAT_FORMAT_ERAS.findLast((era) => era.sectionCount !== LAST_ERA.sectionCount);
export const CURRENT_SECTIONS_SINCE = LAST_OTHER_SPLIT ? LAST_OTHER_SPLIT.to + 1 : FIRST_ERA.from;

const PATTERN_SUMMARY = CAT_FORMAT_ERAS.map(
  (era) => `${catFormatYearsLabel(era)}: ${era.questions} questions, ${era.minutes} minutes, ${era.sectionCount} sections`
).join("; ");

export const CAT_FORMAT_HISTORY_COPY = {
  heading: "Why there are no CAT papers for 2009–2016",
  answer:
    "The IIMs did not release CAT question papers for 2009 to 2016. In 2009 CAT moved from a one-day paper test to a computer-based test, run by Prometric over several days with many question sets, and the papers stopped being made public. That lasted until CAT 2017, when IIM Lucknow published every slot's paper with its answer key. Papers for 2009–2016 found online are memory-based reconstructions, not official papers, so StudyNaksha hosts only the official ones: 2008 and earlier, and 2017 onward.",
  caption: `How the CAT format changed, ${FIRST_ERA.from}–${LAST_ERA.to}`,
  notReleased: "Not released",
};

export const CAT_FORMAT_FAQS: CatFormatFaq[] = [
  {
    question: "Why are there no CAT question papers from 2009 to 2016?",
    answer:
      "The IIMs did not release them. CAT became a computer-based test in 2009, held over several days with many different question sets, and from then on the papers were kept out of the public domain. Publication resumed with CAT 2017.",
  },
  {
    question: "Are CAT 2009–2016 papers available anywhere?",
    answer:
      "Not as official papers. What circulates online for those years is memory-based: questions recalled by candidates and rebuilt by coaching institutes, which can differ from what was actually asked in wording, numbers or options. StudyNaksha hosts only official papers, so it has none for those years.",
  },
  {
    question: "When did the IIMs start releasing CAT papers again?",
    answer: `With CAT 2017. IIM Lucknow, the convenor, published the papers of both slots with their answer keys on iimcat.ac.in in December 2017 and let candidates file objections. Papers have been published every year since, and StudyNaksha has every slot from 2017 to ${PYQ_LATEST_YEAR}.`,
  },
  {
    question: "How has the CAT exam pattern changed since 2008?",
    answer: `${PATTERN_SUMMARY}. Since 2015 the three sections are VARC, DILR and QA, each in its own fixed time block, with type-in-the-answer questions that carry no negative marking.`,
  },
];
