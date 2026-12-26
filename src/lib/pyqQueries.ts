// pyqQueries — server-side MongoDB query functions for cracku_pyq_* (PYQ paper) collections
import { ObjectId } from "mongodb";
import { unstable_cache } from "next/cache";
import { getDb } from "./mongodb";
import { PYQ_PAPERS, getPyqPaper } from "@/constants/pyqPapers";
import { PYQ_TOPICS, PYQ_TOPIC_YEARS, type PyqTopic } from "@/constants/pyqTopics";
import { buildPyqTopicFilter } from "./pyqTopicQuery";
import type {
  PyqSection,
  PyqQuestionType,
  PyqOption,
  PyqQuestion,
  PyqPaper,
  PyqSolvedQuestion,
  PyqSolvedPaper,
  PyqPaperSummary,
  PyqTopicPaper,
  PyqTopicPaperCounts,
  PyqQuestionPlace,
} from "@/app/cat-prep/models/pyq";
import type {
  DailyTest,
  TestSection,
  Question,
  DailyChallengeResult,
  SerializedDailyChallengeResult,
  QuestionResponse,
  SectionResult,
} from "@/app/cat-prep/models/dailyChallenge";
import type { AnalysisInput, AttemptAnalysis, MockTrendPoint } from "@/app/cat-prep/models/analysis";
import { deriveAttemptAnalysis } from "./analysis";
import { fetchQuestionStats } from "./questionStats";
import { recordGradedResponsesSafely } from "./answerLog";
import { PYQ_ATTEMPTS_COLLECTION, PYQ_QUESTIONS_COLLECTION, PYQ_SECTION_ATTEMPTS_COLLECTION } from "@/constants/collections";
import { scopeKey } from "./mockScope";

const SECTION_ORDER: PyqSection[] = ["VARC", "DILR", "QA"];

const QUESTIONS_COLLECTION = PYQ_QUESTIONS_COLLECTION;
const COMPREHENSIONS_COLLECTION = "cracku_pyq_comprehensions";
const ATTEMPTS_COLLECTION = PYQ_ATTEMPTS_COLLECTION;

// Fields a question doc carries that must never reach a browse/paper response.
const ANSWER_FIELDS = { correctOptionIndex: 0, correctAnswer: 0, explanation: 0 } as const;

// ---- Raw MongoDB document types ----

type PyqQuestionDoc = {
  _id: ObjectId;
  paperSlug: string;
  examYear: number;
  examSlot: number | null;
  section: PyqSection;
  questionNumber: number;
  type: PyqQuestionType;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  options: PyqOption[] | null;
  correctOptionIndex?: number | null;
  correctAnswer?: string | null;
  explanation?: { text: string | null; imageUrls: string[]; imagePositions?: number[] };
  comprehensionId: ObjectId | null;
  // Written by PYQ-scraper/scrape_cracku_topics.py; absent on questions cracku never filed.
  topics?: { slug: string; name: string }[];
};

type PyqComprehensionDoc = {
  _id: ObjectId;
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
};

// ---- Helpers ----

function toPyqQuestion(
  doc: PyqQuestionDoc,
  compMap: Map<string, PyqComprehensionDoc>
): PyqQuestion {
  const compId = doc.comprehensionId?.toString();
  const comp = compId ? compMap.get(compId) : undefined;
  if (compId && !comp) {
    console.warn(`[pyqQueries] question ${doc._id} references missing comprehension ${compId}`);
  }

  return {
    id: doc._id.toString(),
    questionNumber: doc.questionNumber,
    section: doc.section,
    type: doc.type,
    text: doc.text,
    imageUrls: doc.imageUrls,
    imagePositions: doc.imagePositions,
    options: doc.options
      ? doc.options.map(({ index, text, imageUrls }) => ({ index, text, imageUrls }))
      : null,
    comprehension: comp
      ? { id: comp._id.toString(), text: comp.text, imageUrls: comp.imageUrls, imagePositions: comp.imagePositions }
      : null,
  };
}

function toPyqSolvedQuestion(
  doc: PyqQuestionDoc,
  compMap: Map<string, PyqComprehensionDoc>
): PyqSolvedQuestion {
  return {
    ...toPyqQuestion(doc, compMap),
    correctOptionIndex: doc.correctOptionIndex ?? null,
    correctAnswer: doc.correctAnswer ?? null,
    explanation: doc.explanation ?? { text: null, imageUrls: [] },
  };
}

async function fetchComprehensionMap(
  questionDocs: PyqQuestionDoc[]
): Promise<Map<string, PyqComprehensionDoc>> {
  const compIds = [
    ...new Set(
      questionDocs.map((q) => q.comprehensionId?.toString()).filter((id): id is string => !!id)
    ),
  ];
  if (compIds.length === 0) return new Map();

  const db = await getDb();
  const compDocs = await db
    .collection<PyqComprehensionDoc>(COMPREHENSIONS_COLLECTION)
    .find({ _id: { $in: compIds.map((id) => new ObjectId(id)) } })
    .toArray();
  return new Map(compDocs.map((c) => [c._id.toString(), c]));
}

// ---- Public API ----

/**
 * Lists all scraped papers with per-section question counts, ordered by the
 * static PYQ_PAPERS list. Papers with no scraped data yet are omitted.
 */
export async function fetchPyqPapersIndex(): Promise<PyqPaperSummary[]> {
  const db = await getDb();
  const rows = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .aggregate<{ _id: { paperSlug: string; section: PyqSection }; count: number }>([
      { $group: { _id: { paperSlug: "$paperSlug", section: "$section" }, count: { $sum: 1 } } },
    ])
    .toArray();

  const countsByPaper = new Map<string, Partial<Record<PyqSection, number>>>();
  for (const { _id, count } of rows) {
    const existing = countsByPaper.get(_id.paperSlug) ?? {};
    existing[_id.section] = count;
    countsByPaper.set(_id.paperSlug, existing);
  }

  return PYQ_PAPERS.filter((p) => countsByPaper.has(p.slug)).map((p) => ({
    paperSlug: p.slug,
    examYear: p.examYear,
    examSlot: p.examSlot,
    sectionCounts: countsByPaper.get(p.slug) ?? {},
  }));
}

// Loads a paper's question docs (ordered) with their comprehensions resolved.
// `includeAnswers` decides at the *query* level whether answer fields are read at all,
// so an answer-free caller cannot leak one by forgetting to strip a field when mapping.
async function loadPaperDocs(
  paperSlug: string,
  includeAnswers: boolean
): Promise<{ questionDocs: PyqQuestionDoc[]; compMap: Map<string, PyqComprehensionDoc> } | null> {
  const db = await getDb();
  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ paperSlug }, includeAnswers ? {} : { projection: ANSWER_FIELDS })
    .sort({ questionNumber: 1 })
    .toArray();
  if (questionDocs.length === 0) return null;

  return { questionDocs, compMap: await fetchComprehensionMap(questionDocs) };
}

function groupBySection<T>(
  questionDocs: PyqQuestionDoc[],
  map: (doc: PyqQuestionDoc) => T
): { name: PyqSection; questions: T[] }[] {
  const bySection = new Map<PyqSection, T[]>(SECTION_ORDER.map((name) => [name, []]));
  for (const doc of questionDocs) {
    bySection.get(doc.section)?.push(map(doc));
  }
  return SECTION_ORDER.map((name) => ({ name, questions: bySection.get(name) ?? [] }));
}

// The static PYQ_PAPERS entry is authoritative; the scraped doc is the fallback for a
// paper that has data but no constants entry yet.
function resolvePaperMeta(paperSlug: string, first: PyqQuestionDoc) {
  const meta = getPyqPaper(paperSlug);
  return {
    paperSlug,
    examYear: meta?.examYear ?? first.examYear,
    examSlot: meta?.examSlot ?? first.examSlot,
  };
}

/**
 * Fetches a full paper as flat per-section question lists (VARC -> DILR -> QA),
 * each question carrying its shared comprehension inline (if any). Answers and
 * explanations are excluded at the query level, not just omitted when mapping.
 */
export async function fetchPyqPaper(paperSlug: string): Promise<PyqPaper | null> {
  const loaded = await loadPaperDocs(paperSlug, false);
  if (!loaded) return null;
  const { questionDocs, compMap } = loaded;

  return {
    ...resolvePaperMeta(paperSlug, questionDocs[0]),
    sections: groupBySection(questionDocs, (doc) => toPyqQuestion(doc, compMap)),
  };
}

/**
 * The same paper with every answer key and explanation attached, for the server-rendered
 * "full paper with solutions" section. Kept separate from `fetchPyqPaper` so the browse
 * player and the mock test keep reading an answer-free shape.
 */
export async function fetchPyqPaperSolutions(paperSlug: string): Promise<PyqSolvedPaper | null> {
  const loaded = await loadPaperDocs(paperSlug, true);
  if (!loaded) return null;
  const { questionDocs, compMap } = loaded;

  return {
    ...resolvePaperMeta(paperSlug, questionDocs[0]),
    sections: groupBySection(questionDocs, (doc) => toPyqSolvedQuestion(doc, compMap)),
  };
}

async function loadDocsByIds(
  ids: string[],
  includeAnswers: boolean
): Promise<{ questionDocs: PyqQuestionDoc[]; compMap: Map<string, PyqComprehensionDoc> }> {
  const valid = ids.filter((id) => ObjectId.isValid(id));
  if (valid.length === 0) return { questionDocs: [], compMap: new Map() };
  const db = await getDb();
  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ _id: { $in: valid.map((id) => new ObjectId(id)) } }, includeAnswers ? {} : { projection: ANSWER_FIELDS })
    .toArray();
  return { questionDocs, compMap: await fetchComprehensionMap(questionDocs) };
}

/** Questions by id from any papers, answer-free at the query level, each with its comprehension; unknown ids are left out. */
export async function fetchPyqQuestionsByIds(ids: string[]): Promise<PyqQuestion[]> {
  const { questionDocs, compMap } = await loadDocsByIds(ids, false);
  return questionDocs.map((doc) => toPyqQuestion(doc, compMap));
}

/** The same with answer keys and explanations attached. */
export async function fetchPyqSolvedQuestionsByIds(ids: string[]): Promise<PyqSolvedQuestion[]> {
  const { questionDocs, compMap } = await loadDocsByIds(ids, true);
  return questionDocs.map((doc) => toPyqSolvedQuestion(doc, compMap));
}

/** One question with its answer key and explanation, for showing the solution once an answer is graded. */
export async function fetchPyqSolvedQuestion(id: string): Promise<PyqSolvedQuestion | null> {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const doc = await db.collection<PyqQuestionDoc>(QUESTIONS_COLLECTION).findOne({ _id: new ObjectId(id) });
  return doc ? toPyqSolvedQuestion(doc, await fetchComprehensionMap([doc])) : null;
}

// ---- By topic ----

// Topic counts only change when the scraper re-tags, so an hour of staleness costs nothing.
const PYQ_TOPIC_COUNTS_REVALIDATE_SECONDS = 3600;

/**
 * How many questions each topic has on each paper in the offered years, in one $facet pass.
 * The picker sums it by year; pagination reads it per paper. Only papers in PYQ_PAPERS are
 * counted — the set leaves out a scraped paper with no entry there, and the two must agree.
 */
export const fetchPyqTopicPaperCounts = unstable_cache(
  async (): Promise<PyqTopicPaperCounts> => {
    const db = await getDb();
    const facets = Object.fromEntries(
      PYQ_TOPICS.map((topic) => [
        topic.slug,
        [
          { $match: buildPyqTopicFilter(topic, PYQ_TOPIC_YEARS) },
          { $group: { _id: "$paperSlug", count: { $sum: 1 } } },
        ],
      ])
    );
    const [row] = await db
      .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
      .aggregate<Record<string, { _id: string; count: number }[]>>([
        { $match: { paperSlug: { $in: PYQ_PAPERS.map((p) => p.slug) } } },
        { $facet: facets },
      ])
      .toArray();

    return Object.fromEntries(
      PYQ_TOPICS.map((topic) => [
        topic.slug,
        Object.fromEntries((row?.[topic.slug] ?? []).map(({ _id, count }) => [_id, count])),
      ])
    );
  },
  ["pyq-topic-paper-counts"],
  { revalidate: PYQ_TOPIC_COUNTS_REVALIDATE_SECONDS }
);

/**
 * A topic's questions on the given papers, answers and explanations attached, one entry
 * per paper in PYQ_PAPERS order (newest first) and each paper's questions in order. Takes
 * the papers rather than the whole selection, so a page reads only its own share.
 */
export async function fetchPyqTopicPapers(
  topic: PyqTopic,
  years: number[],
  paperSlugs: string[]
): Promise<PyqTopicPaper[]> {
  if (years.length === 0 || paperSlugs.length === 0) return [];
  const db = await getDb();
  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ ...buildPyqTopicFilter(topic, years), paperSlug: { $in: paperSlugs } })
    .sort({ questionNumber: 1 })
    .toArray();
  const compMap = await fetchComprehensionMap(questionDocs);

  const byPaper = new Map<string, PyqSolvedQuestion[]>();
  for (const doc of questionDocs) {
    const questions = byPaper.get(doc.paperSlug) ?? [];
    questions.push(toPyqSolvedQuestion(doc, compMap));
    byPaper.set(doc.paperSlug, questions);
  }

  return PYQ_PAPERS.flatMap((p) => {
    const questions = byPaper.get(p.slug);
    return questions
      ? [{ paperSlug: p.slug, examYear: p.examYear, examSlot: p.examSlot, questions }]
      : [];
  });
}

type PlaceDoc = Omit<PyqQuestionPlace, "id" | "comprehensionId" | "tagSlugs"> & {
  _id: ObjectId;
  comprehensionId: ObjectId | null;
  topics?: { slug: string }[];
};

/**
 * Every question in the offered years with its place and tags but none of its content, so a page can choose
 * questions on a topic without reading whole papers. Changes only when the scraper re-tags.
 */
export const fetchPyqQuestionPlaces = unstable_cache(
  async (): Promise<PyqQuestionPlace[]> => {
    const papers = PYQ_PAPERS.filter((p) => PYQ_TOPIC_YEARS.includes(p.examYear)).map((p) => p.slug);
    const db = await getDb();
    const docs = await db
      .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
      .aggregate<PlaceDoc>([
        { $match: { paperSlug: { $in: papers } } },
        {
          $project: {
            paperSlug: 1,
            examYear: 1,
            section: 1,
            type: 1,
            questionNumber: 1,
            comprehensionId: 1,
            "topics.slug": 1,
            explained: {
              $or: [
                { $gt: [{ $strLenCP: { $ifNull: ["$explanation.text", ""] } }, 0] },
                { $gt: [{ $size: { $ifNull: ["$explanation.imageUrls", []] } }, 0] },
              ],
            },
          },
        },
      ])
      .toArray();
    return docs.map(({ _id, comprehensionId, topics, ...rest }) => ({
      ...rest,
      id: _id.toString(),
      comprehensionId: comprehensionId?.toString() ?? null,
      tagSlugs: (topics ?? []).map((t) => t.slug),
    }));
  },
  ["pyq-question-places"],
  { revalidate: PYQ_TOPIC_COUNTS_REVALIDATE_SECONDS }
);

// ---- Mock test ----

function getPyqMockSectionTimeLimitSeconds(): number {
  const raw = process.env.PYQ_MOCK_SECTION_TIME_SECONDS;
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 2400;
}

/**
 * Builds a timed, 3-section mock test from the same flat paper data `fetchPyqPaper`
 * returns, just reshaped into the DailyTest sectioned-test format. Answers are
 * already excluded by `fetchPyqPaper`'s query-level projection.
 */
export async function fetchPyqMockTest(paperSlug: string): Promise<DailyTest | null> {
  const paper = await fetchPyqPaper(paperSlug);
  if (!paper) return null;

  const sectionTimeLimit = getPyqMockSectionTimeLimitSeconds();

  const sections: TestSection[] = paper.sections.map((s) => ({
    name: s.name,
    timeLimitSeconds: sectionTimeLimit,
    questions: s.questions.map((q, i) => ({
      questionId: q.id,
      order: i + 1,
      type: q.type,
      text: q.text ?? "",
      imageUrls: q.imageUrls,
      imagePositions: q.imagePositions,
      options: q.options
        ? q.options.map((o) => ({ index: o.index, text: o.text, imageUrls: o.imageUrls }))
        : null,
      // CAT has no per-question time limit — only a per-section budget
      timeLimitSeconds: null,
      comprehension: q.comprehension
        ? { text: q.comprehension.text ?? "", imageUrls: q.comprehension.imageUrls, imagePositions: q.comprehension.imagePositions }
        : null,
    })),
  }));

  return { testId: paperSlug, sections };
}

/**
 * Builds the same sectioned DailyTest shape as `fetchPyqMockTest`, but for the
 * post-submission review screen: answers and explanations are included since the
 * attempt is already graded, so there's nothing left to leak.
 */
export async function fetchPyqMockReviewTest(paperSlug: string): Promise<DailyTest | null> {
  const db = await getDb();
  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ paperSlug })
    .sort({ questionNumber: 1 })
    .toArray();
  if (questionDocs.length === 0) return null;

  const compMap = await fetchComprehensionMap(questionDocs);
  const sectionTimeLimit = getPyqMockSectionTimeLimitSeconds();

  const questionsBySection = new Map<PyqSection, Question[]>(
    SECTION_ORDER.map((name) => [name, []])
  );
  for (const doc of questionDocs) {
    const compId = doc.comprehensionId?.toString();
    const comp = compId ? compMap.get(compId) : undefined;
    questionsBySection.get(doc.section)?.push({
      questionId: doc._id.toString(),
      order: doc.questionNumber,
      type: doc.type,
      text: doc.text ?? "",
      imageUrls: doc.imageUrls,
      imagePositions: doc.imagePositions,
      options: doc.options
        ? doc.options.map((o) => ({ index: o.index, text: o.text, imageUrls: o.imageUrls }))
        : null,
      timeLimitSeconds: null,
      comprehension: comp ? { text: comp.text ?? "", imageUrls: comp.imageUrls, imagePositions: comp.imagePositions } : null,
      explanation: doc.explanation
        ? { text: doc.explanation.text, imageUrls: doc.explanation.imageUrls, imagePositions: doc.explanation.imagePositions }
        : null,
    });
  }

  const sections: TestSection[] = SECTION_ORDER.map((name) => ({
    name,
    timeLimitSeconds: sectionTimeLimit,
    questions: questionsBySection.get(name) ?? [],
  }));

  return { testId: paperSlug, sections };
}

// Builds the derived analysis for a graded attempt by joining each question's response with its
// crowd stats (topic from the question doc, difficulty/peer data from question_stats). Defensive:
// a stats-layer failure must never fail grading, so it returns null and the UI falls back.
async function computeAttemptAnalysis(
  paperSlug: string,
  questionDocs: PyqQuestionDoc[],
  sections: SectionResult[],
  totalTimeSeconds: number
): Promise<AttemptAnalysis | null> {
  try {
    const responseById = new Map<string, QuestionResponse>();
    for (const sec of sections) {
      for (const [qid, resp] of Object.entries(sec.responses)) responseById.set(qid, resp);
    }
    const stats = await fetchQuestionStats(questionDocs.map((d) => d._id.toString()));
    const input: AnalysisInput = {
      paperSlug,
      totalTimeSeconds,
      questions: questionDocs.flatMap((d) => {
        const qid = d._id.toString();
        const resp = responseById.get(qid);
        if (!resp) return [];
        return [
          {
            questionId: qid,
            section: d.section,
            type: d.type,
            topic: d.topics?.[0]?.name ?? null,
            given: resp.given,
            correct: resp.correct,
            marks: resp.marks,
            timeSpentSeconds: resp.timeSpentSeconds,
            stats: stats[qid],
          },
        ];
      }),
    };
    return deriveAttemptAnalysis(input);
  } catch (err) {
    console.error("[pyqQueries] analysis computation failed:", err);
    return null;
  }
}

/**
 * Grades answers to past-paper questions, section by section, with real CAT marking: +3/−1 MCQ, +3/0 TITA.
 * Shared by the full mock and the single-section mock, so both mark the same way.
 */
function gradePyqSections(
  questionDocs: PyqQuestionDoc[],
  names: PyqSection[],
  responses: Record<string, number | null>,
  timings: Record<string, number>
): { sections: SectionResult[]; totalScore: number; totalMarks: number } {
  let totalScore = 0;
  let totalMarks = 0;
  const sections: SectionResult[] = names.map((name) => {
    const sectionQuestions = questionDocs.filter((q) => q.section === name);
    let sectionScore = 0;
    const sectionMarks = sectionQuestions.length * 3;
    const sectionResponses: Record<string, QuestionResponse> = {};

    for (const q of sectionQuestions) {
      const qid = q._id.toString();
      const given = responses[qid] ?? null;
      let correct = false;
      let marks = 0;
      let correctAnswer: number | null = null;

      if (q.type === "mcq") {
        correctAnswer = q.correctOptionIndex ?? null;
        if (given !== null && correctAnswer !== null) {
          correct = given === correctAnswer;
          marks = correct ? 3 : -1;
        }
      } else {
        const expectedNum = q.correctAnswer != null ? parseFloat(q.correctAnswer) : null;
        correctAnswer = expectedNum;
        if (given !== null && expectedNum !== null) {
          const g = Math.round(given * 100) / 100;
          const e = Math.round(expectedNum * 100) / 100;
          correct = g === e;
          marks = correct ? 3 : 0;
        }
      }

      sectionScore += marks;
      sectionResponses[qid] = {
        type: q.type,
        given,
        correct,
        marks,
        correctAnswer,
        timeSpentSeconds: timings[qid] ?? 0,
      };
    }

    totalScore += sectionScore;
    totalMarks += sectionMarks;
    return { name, score: sectionScore, totalMarks: sectionMarks, responses: sectionResponses };
  });

  return { sections, totalScore, totalMarks };
}

/**
 * Grades the user's mock-test answers (+3/-1 MCQ, +3/0 TITA, matching real CAT
 * marking), saves the attempt, and returns the full result. Throws if an attempt
 * already exists for this (paperSlug, uid) pair.
 */
export async function gradeAndSavePyqMockAttempt(params: {
  paperSlug: string;
  uid: string;
  responses: Record<string, number | null>;
  timings: Record<string, number>;
  totalTimeSeconds: number;
}): Promise<DailyChallengeResult> {
  const { paperSlug, uid, responses, timings, totalTimeSeconds } = params;
  const db = await getDb();

  const existing = await db
    .collection(ATTEMPTS_COLLECTION)
    .findOne({ paperSlug, userId: uid }, { projection: { _id: 1 } });
  if (existing) throw new DuplicatePyqAttemptError();

  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ paperSlug })
    .sort({ questionNumber: 1 })
    .toArray();
  if (questionDocs.length === 0) throw new Error(`No questions found for paper: ${paperSlug}`);

  const { sections, totalScore, totalMarks } = gradePyqSections(questionDocs, SECTION_ORDER, responses, timings);

  const completedAt = new Date();
  const result: DailyChallengeResult = {
    testId: paperSlug,
    score: totalScore,
    totalMarks,
    totalTimeSeconds,
    completedAt,
    sections,
  };

  const analysis = await computeAttemptAnalysis(paperSlug, questionDocs, sections, totalTimeSeconds);

  await db.collection(ATTEMPTS_COLLECTION).insertOne({
    paperSlug,
    userId: uid,
    score: totalScore,
    totalQuestions: questionDocs.length,
    totalMarks,
    totalTimeSeconds,
    createdAt: completedAt,
    result: { ...result, completedAt: completedAt.toISOString() },
    analysis,
  });

  await recordGradedResponsesSafely({
    uid,
    source: "pyq_mock",
    setKey: paperSlug,
    responses: Object.assign({}, ...sections.map((s) => s.responses)),
    at: completedAt,
  });

  return result;
}

// ---- One section of a paper, taken on its own (the personal plan's starting sectionals) ----

/** One section of a paper as a timed test, the same 40 minutes the full mock gives each section. */
export async function fetchPyqSectionTest(paperSlug: string, section: PyqSection): Promise<DailyTest | null> {
  const full = await fetchPyqMockTest(paperSlug);
  const only = full?.sections.find((s) => s.name === section);
  if (!full || !only || only.questions.length === 0) return null;
  return { testId: scopeKey({ paperSlug, section }), sections: [only] };
}

type SectionAttemptDoc = {
  paperSlug: string;
  section: PyqSection;
  userId: string;
  score: number;
  totalQuestions: number;
  totalMarks: number;
  totalTimeSeconds: number;
  createdAt: Date;
  result: SerializedDailyChallengeResult;
};

/** Grades and saves one section taken on its own. Throws DuplicatePyqAttemptError on a second attempt at it. */
export async function gradeAndSavePyqSectionAttempt(params: {
  paperSlug: string;
  section: PyqSection;
  uid: string;
  responses: Record<string, number | null>;
  timings: Record<string, number>;
  totalTimeSeconds: number;
}): Promise<DailyChallengeResult> {
  const { paperSlug, section, uid, responses, timings, totalTimeSeconds } = params;
  const db = await getDb();
  const attempts = db.collection<SectionAttemptDoc>(PYQ_SECTION_ATTEMPTS_COLLECTION);

  if (await attempts.findOne({ paperSlug, section, userId: uid }, { projection: { _id: 1 } })) throw new DuplicatePyqAttemptError();

  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ paperSlug, section })
    .sort({ questionNumber: 1 })
    .toArray();
  if (questionDocs.length === 0) throw new Error(`No ${section} questions found for paper: ${paperSlug}`);

  const { sections, totalScore, totalMarks } = gradePyqSections(questionDocs, [section], responses, timings);
  const completedAt = new Date();
  const result: DailyChallengeResult = {
    testId: scopeKey({ paperSlug, section }),
    score: totalScore,
    totalMarks,
    totalTimeSeconds,
    completedAt,
    sections,
  };

  await attempts.insertOne({
    paperSlug,
    section,
    userId: uid,
    score: totalScore,
    totalQuestions: questionDocs.length,
    totalMarks,
    totalTimeSeconds,
    createdAt: completedAt,
    result: { ...result, completedAt: completedAt.toISOString() },
  });

  await recordGradedResponsesSafely({ uid, source: "pyq_section", setKey: paperSlug, responses: sections[0].responses, at: completedAt });
  return result;
}

export async function getStoredPyqSectionResult(uid: string, paperSlug: string, section: PyqSection): Promise<DailyChallengeResult | null> {
  const db = await getDb();
  const doc = await db.collection<SectionAttemptDoc>(PYQ_SECTION_ATTEMPTS_COLLECTION).findOne({ paperSlug, section, userId: uid });
  return doc ? { ...doc.result, completedAt: new Date(doc.result.completedAt) } : null;
}

/**
 * Retrieves a stored PYQ mock-test attempt. Returns null if not found.
 */
export async function getStoredPyqMockResult(
  uid: string,
  paperSlug: string
): Promise<DailyChallengeResult | null> {
  const db = await getDb();
  const doc = await db
    .collection<{ result: SerializedDailyChallengeResult }>(ATTEMPTS_COLLECTION)
    .findOne({ paperSlug, userId: uid });
  if (!doc) return null;

  return { ...doc.result, completedAt: new Date(doc.result.completedAt) };
}

/**
 * Retrieves the stored analysis block for a submitted attempt, or null — for a paper the user
 * has not attempted, or an attempt graded before the analysis block existed (those are filled
 * in by scripts/backfill-analysis.mjs).
 */
export async function getStoredPyqMockAnalysis(
  uid: string,
  paperSlug: string
): Promise<AttemptAnalysis | null> {
  const db = await getDb();
  const doc = await db
    .collection<{ analysis?: AttemptAnalysis | null }>(ATTEMPTS_COLLECTION)
    .findOne({ paperSlug, userId: uid }, { projection: { analysis: 1 } });
  return doc?.analysis ?? null;
}

/**
 * Returns the analysis for a user's attempt, computing and caching it on first view for attempts
 * graded before the analysis block existed (lazy backfill). Null if the paper is not attempted.
 */
export async function fetchOrComputePyqMockAnalysis(
  uid: string,
  paperSlug: string
): Promise<AttemptAnalysis | null> {
  const db = await getDb();
  const doc = await db
    .collection<{ _id: ObjectId; analysis?: AttemptAnalysis | null; result: SerializedDailyChallengeResult }>(ATTEMPTS_COLLECTION)
    .findOne({ paperSlug, userId: uid });
  if (!doc) return null;
  if (doc.analysis) return doc.analysis;

  const questionDocs = await db
    .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
    .find({ paperSlug })
    .sort({ questionNumber: 1 })
    .toArray();
  const analysis = await computeAttemptAnalysis(
    paperSlug,
    questionDocs,
    doc.result.sections,
    doc.result.totalTimeSeconds
  );
  if (analysis) {
    await db.collection(ATTEMPTS_COLLECTION).updateOne({ _id: doc._id }, { $set: { analysis } });
  }
  return analysis;
}

/**
 * A user's mock history as a trend, one point per attempt that carries an analysis block,
 * oldest first. Read straight from the stored analysis, so it's a cheap projection.
 */
export async function fetchUserMockTrend(uid: string): Promise<MockTrendPoint[]> {
  const db = await getDb();
  const docs = await db
    .collection<{ paperSlug: string; createdAt: Date; analysis?: AttemptAnalysis | null }>(ATTEMPTS_COLLECTION)
    .find({ userId: uid, analysis: { $ne: null } }, { projection: { paperSlug: 1, createdAt: 1, analysis: 1 } })
    .sort({ createdAt: 1 })
    .toArray();

  const points: MockTrendPoint[] = [];
  for (const d of docs) {
    const a = d.analysis;
    if (!a) continue;
    const wasteSec = a.timeLeak.wrongSec + a.timeLeak.blankSec + a.timeLeak.overtimeSec;
    const wastePct = a.timeLeak.totalSec > 0 ? Math.round((wasteSec / a.timeLeak.totalSec) * 100) : 0;
    points.push({
      paperSlug: d.paperSlug,
      completedAt: (d.createdAt instanceof Date ? d.createdAt : new Date(d.createdAt)).toISOString(),
      net: a.net,
      totalMarks: a.totalMarks,
      accuracy: a.accuracy,
      percentile: a.percentile,
      wastePct,
      totalTimeSeconds: a.totalTimeSeconds,
      attempted: a.attempted,
      avgSecPerQ: a.attempted > 0 ? Math.round(a.totalTimeSeconds / a.attempted) : 0,
      sections: a.sections.map((s) => {
        const att = s.correct + s.wrong;
        return { name: s.name, accuracy: att > 0 ? Math.round((s.correct / att) * 100) : 0 };
      }),
    });
  }
  return points;
}

/**
 * Per-paper count of mock-test questions actually answered (given !== null),
 * across every attempt this user has submitted. Used for the PYQ progress bar.
 */
export async function getPyqMockAnsweredCounts(uid: string): Promise<Record<string, number>> {
  const db = await getDb();
  const docs = await db
    .collection<{ paperSlug: string; result: SerializedDailyChallengeResult }>(ATTEMPTS_COLLECTION)
    .find({ userId: uid }, { projection: { paperSlug: 1, "result.sections": 1 } })
    .toArray();

  const counts: Record<string, number> = {};
  for (const doc of docs) {
    counts[doc.paperSlug] = doc.result.sections.reduce(
      (sum, section) => sum + Object.values(section.responses).filter((r) => r.given !== null).length,
      0
    );
  }
  return counts;
}

export class DuplicatePyqAttemptError extends Error {
  constructor() {
    super("Mock test already submitted for this paper.");
    this.name = "DuplicatePyqAttemptError";
  }
}
