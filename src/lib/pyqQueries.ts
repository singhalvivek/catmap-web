// pyqQueries — server-side MongoDB query functions for cracku_pyq_* (CAT and XAT paper) collections
import { ObjectId } from "mongodb";
import { unstable_cache } from "next/cache";
import { getDb } from "./mongodb";
import { ALL_PYQ_PAPERS, PYQ_EXAM_PAPERS, PYQ_EXAM_SECTIONS, getPyqPaper, hasPyqMock } from "@/constants/pyqPapers";
import { xatRulesFor } from "@/constants/xatRules";
import { ALL_PYQ_TOPICS, PYQ_TOPIC_EXAM_YEARS, type PyqTopic } from "@/constants/pyqTopics";
import { buildPyqTopicFilter } from "./pyqTopicQuery";
import type {
  PyqExam,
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
import { deliveryUrls } from "./imageCdn";
import { ruleLinksForQuestion } from "@/app/cat-prep/lib/revision";
import { mockSchemeFor, scoreMockAttempt, toHundredths, unansweredPenaltyOf } from "./mockScoring";

const QUESTIONS_COLLECTION = "cracku_pyq_questions";
const COMPREHENSIONS_COLLECTION = "cracku_pyq_comprehensions";
const ATTEMPTS_COLLECTION = "pyq_attempts";

// Fields a question doc carries that must never reach a browse/paper response.
const ANSWER_FIELDS = { correctOptionIndex: 0, correctAnswer: 0, explanation: 0 } as const;

// ---- Raw MongoDB document types ----

type PyqQuestionDoc = {
  _id: ObjectId;
  paperSlug: string;
  // Written on the XAT imports (PYQ-scraper/import_xat_cl.py); the CAT docs carry none.
  exam?: PyqExam;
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
    imageUrls: deliveryUrls(doc.imageUrls),
    imagePositions: doc.imagePositions,
    options: doc.options
      ? doc.options.map(({ index, text, imageUrls }) => ({ index, text, imageUrls: deliveryUrls(imageUrls) }))
      : null,
    comprehension: comp
      ? { id: comp._id.toString(), text: comp.text, imageUrls: deliveryUrls(comp.imageUrls), imagePositions: comp.imagePositions }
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
    explanation: doc.explanation
      ? {
          ...doc.explanation,
          imageUrls: deliveryUrls(doc.explanation.imageUrls),
          concepts: ruleLinksForQuestion(doc._id.toString()),
        }
      : { text: null, imageUrls: [] },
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
 * Lists every scraped paper, CAT then XAT, with per-section question counts, ordered by
 * the static ALL_PYQ_PAPERS list. Papers with no scraped data yet are omitted.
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

  return ALL_PYQ_PAPERS.filter((p) => countsByPaper.has(p.slug)).map((p) => ({
    paperSlug: p.slug,
    exam: p.exam,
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
  exam: PyqExam,
  map: (doc: PyqQuestionDoc) => T
): { name: PyqSection; questions: T[] }[] {
  const order = PYQ_EXAM_SECTIONS[exam];
  const bySection = new Map<PyqSection, T[]>(order.map((name) => [name, []]));
  for (const doc of questionDocs) {
    bySection.get(doc.section)?.push(map(doc));
  }
  return order.map((name) => ({ name, questions: bySection.get(name) ?? [] }));
}

// The static ALL_PYQ_PAPERS entry is authoritative; the scraped doc is the fallback for a
// paper that has data but no constants entry yet.
function resolvePaperMeta(paperSlug: string, first: PyqQuestionDoc) {
  const meta = getPyqPaper(paperSlug);
  return {
    paperSlug,
    exam: meta?.exam ?? first.exam ?? "CAT",
    examYear: meta?.examYear ?? first.examYear,
    examSlot: meta?.examSlot ?? first.examSlot,
  };
}

/**
 * Fetches a full paper as flat per-section question lists in its exam's order (VARC -> DILR -> QA),
 * each question carrying its shared comprehension inline (if any). Answers and
 * explanations are excluded at the query level, not just omitted when mapping.
 */
export async function fetchPyqPaper(paperSlug: string): Promise<PyqPaper | null> {
  const loaded = await loadPaperDocs(paperSlug, false);
  if (!loaded) return null;
  const { questionDocs, compMap } = loaded;

  const meta = resolvePaperMeta(paperSlug, questionDocs[0]);
  return { ...meta, sections: groupBySection(questionDocs, meta.exam, (doc) => toPyqQuestion(doc, compMap)) };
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

  const meta = resolvePaperMeta(paperSlug, questionDocs[0]);
  return { ...meta, sections: groupBySection(questionDocs, meta.exam, (doc) => toPyqSolvedQuestion(doc, compMap)) };
}

// ---- By topic ----

// Topic counts only change when the scraper re-tags, so an hour of staleness costs nothing.
const PYQ_TOPIC_COUNTS_REVALIDATE_SECONDS = 3600;

/**
 * How many questions each CAT and XAT topic has on each paper in its exam's offered years, in
 * one $facet pass. The picker sums it by year; pagination reads it per paper. Only papers in
 * ALL_PYQ_PAPERS are counted — the set leaves out a scraped paper with no entry there, and the
 * two must agree — and each topic only on its own exam's papers.
 */
export const fetchPyqTopicPaperCounts = unstable_cache(
  async (): Promise<PyqTopicPaperCounts> => {
    const db = await getDb();
    const facets = Object.fromEntries(
      ALL_PYQ_TOPICS.map((topic) => [
        topic.slug,
        [
          { $match: buildPyqTopicFilter(topic, PYQ_TOPIC_EXAM_YEARS[topic.exam]) },
          { $group: { _id: "$paperSlug", count: { $sum: 1 } } },
        ],
      ])
    );
    const [row] = await db
      .collection<PyqQuestionDoc>(QUESTIONS_COLLECTION)
      .aggregate<Record<string, { _id: string; count: number }[]>>([
        { $match: { paperSlug: { $in: ALL_PYQ_PAPERS.map((p) => p.slug) } } },
        { $facet: facets },
      ])
      .toArray();

    return Object.fromEntries(
      ALL_PYQ_TOPICS.map((topic) => [
        topic.slug,
        Object.fromEntries((row?.[topic.slug] ?? []).map(({ _id, count }) => [_id, count])),
      ])
    );
  },
  // v3: the XAT topics joined; a carried-over cache would lack them.
  ["pyq-topic-paper-counts-v3"],
  { revalidate: PYQ_TOPIC_COUNTS_REVALIDATE_SECONDS }
);

/**
 * A topic's questions on the given papers, answers and explanations attached, one entry
 * per paper in its exam's paper order (newest first) and each paper's questions in order.
 * Takes the papers rather than the whole selection, so a page reads only its own share.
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
    .find(buildPyqTopicFilter(topic, years, paperSlugs))
    .sort({ questionNumber: 1 })
    .toArray();
  const compMap = await fetchComprehensionMap(questionDocs);

  const byPaper = new Map<string, PyqSolvedQuestion[]>();
  for (const doc of questionDocs) {
    const questions = byPaper.get(doc.paperSlug) ?? [];
    questions.push(toPyqSolvedQuestion(doc, compMap));
    byPaper.set(doc.paperSlug, questions);
  }

  return PYQ_EXAM_PAPERS[topic.exam].flatMap((p) => {
    const questions = byPaper.get(p.slug);
    return questions
      ? [{ paperSlug: p.slug, exam: p.exam, examYear: p.examYear, examSlot: p.examSlot, questions }]
      : [];
  });
}

// ---- Mock test ----

function getPyqMockSectionTimeLimitSeconds(): number {
  const raw = process.env.PYQ_MOCK_SECTION_TIME_SECONDS;
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 2400;
}

/**
 * The sectioned-test shape of a paper's mock. CAT times each section on its own clock, in order;
 * XAT times its Part 1 as one block for all three sections (the year's minutes in XAT_RULES), so
 * its sections carry no clock of their own and can be switched freely.
 */
function toMockTest(
  paperSlug: string,
  meta: { exam: PyqExam; examYear: number },
  sections: { name: PyqSection; questions: Question[] }[]
): DailyTest {
  const xat = meta.exam === "XAT" ? xatRulesFor(meta.examYear) : undefined;
  const sectionSeconds = xat ? 0 : getPyqMockSectionTimeLimitSeconds();
  return {
    testId: paperSlug,
    sections: sections.map((s): TestSection => ({ name: s.name, timeLimitSeconds: sectionSeconds, questions: s.questions })),
    ...(xat && { totalTimeLimitSeconds: xat.part1Minutes * 60 }),
  };
}

/**
 * Builds a timed, 3-section mock test from the same flat paper data `fetchPyqPaper`
 * returns, just reshaped into the DailyTest sectioned-test format. Answers are
 * already excluded by `fetchPyqPaper`'s query-level projection.
 */
export async function fetchPyqMockTest(paperSlug: string): Promise<DailyTest | null> {
  const paper = await fetchPyqPaper(paperSlug);
  if (!paper || !hasPyqMock(paper)) return null;

  return toMockTest(
    paperSlug,
    paper,
    paper.sections.map((s) => ({
      name: s.name,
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
        // Neither exam has a per-question time limit
        timeLimitSeconds: null,
        comprehension: q.comprehension
          ? { text: q.comprehension.text ?? "", imageUrls: q.comprehension.imageUrls, imagePositions: q.comprehension.imagePositions }
          : null,
      })),
    }))
  );
}

/**
 * Builds the same sectioned DailyTest shape as `fetchPyqMockTest`, but for the
 * post-submission review screen: answers and explanations are included since the
 * attempt is already graded, so there's nothing left to leak.
 */
export async function fetchPyqMockReviewTest(paperSlug: string): Promise<DailyTest | null> {
  const loaded = await loadPaperDocs(paperSlug, true);
  if (!loaded) return null;
  const { questionDocs, compMap } = loaded;
  const meta = resolvePaperMeta(paperSlug, questionDocs[0]);
  if (!hasPyqMock(meta)) return null;

  const sections = groupBySection(questionDocs, meta.exam, (doc): Question => {
    const compId = doc.comprehensionId?.toString();
    const comp = compId ? compMap.get(compId) : undefined;
    return {
      questionId: doc._id.toString(),
      order: doc.questionNumber,
      type: doc.type,
      text: doc.text ?? "",
      imageUrls: deliveryUrls(doc.imageUrls),
      imagePositions: doc.imagePositions,
      options: doc.options
        ? doc.options.map((o) => ({ index: o.index, text: o.text, imageUrls: deliveryUrls(o.imageUrls) }))
        : null,
      timeLimitSeconds: null,
      comprehension: comp
        ? { text: comp.text ?? "", imageUrls: deliveryUrls(comp.imageUrls), imagePositions: comp.imagePositions }
        : null,
      explanation: doc.explanation
        ? {
            text: doc.explanation.text,
            imageUrls: deliveryUrls(doc.explanation.imageUrls),
            imagePositions: doc.explanation.imagePositions,
            concepts: ruleLinksForQuestion(doc._id.toString()),
          }
        : null,
    };
  });

  return toMockTest(paperSlug, meta, sections);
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

// The key a response is checked against: the option index of an MCQ, the number of a TITA.
function answerKeyOf(doc: PyqQuestionDoc): number | null {
  if (doc.type === "mcq") return doc.correctOptionIndex ?? null;
  return doc.correctAnswer != null ? parseFloat(doc.correctAnswer) : null;
}

/**
 * Grades the user's mock-test answers by the paper's own marking (mockScoring: CAT's +3/-1 MCQ,
 * +3/0 TITA, or the XAT year's +1/-0.25 with its unanswered penalty across the whole paper),
 * saves the attempt, and returns the full result. Throws if an attempt already exists for this
 * (paperSlug, uid) pair.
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
  const meta = resolvePaperMeta(paperSlug, questionDocs[0]);
  const scheme = mockSchemeFor(meta);
  if (!scheme) throw new Error(`Paper has no timed mock: ${paperSlug}`);

  const bySection = groupBySection(questionDocs, meta.exam, (doc) => doc);
  const graded = bySection.flatMap((s) => s.questions);
  const answers = graded.map((q) => ({
    type: q.type,
    given: responses[q._id.toString()] ?? null,
    correctAnswer: answerKeyOf(q),
  }));
  const score = scoreMockAttempt(answers, scheme);

  const responseById = new Map<string, QuestionResponse>(
    graded.map((q, i) => {
      const qid = q._id.toString();
      return [qid, { ...answers[i], ...score.marked[i], timeSpentSeconds: timings[qid] ?? 0 }];
    })
  );
  const sections: SectionResult[] = bySection.map(({ name, questions }) => {
    const sectionResponses: Record<string, QuestionResponse> = {};
    let sectionScore = 0;
    for (const q of questions) {
      const qid = q._id.toString();
      const response = responseById.get(qid)!;
      sectionResponses[qid] = response;
      sectionScore += response.marks;
    }
    return {
      name,
      score: toHundredths(sectionScore),
      totalMarks: questions.length * scheme.correct,
      responses: sectionResponses,
    };
  });

  const totalScore = score.score;
  const totalMarks = graded.length * scheme.correct;
  const unansweredPenalty = unansweredPenaltyOf(score, scheme);
  const completedAt = new Date();
  const result: DailyChallengeResult = {
    testId: paperSlug,
    score: totalScore,
    totalMarks,
    totalTimeSeconds,
    completedAt,
    sections,
    ...(unansweredPenalty && { unansweredPenalty }),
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

  return result;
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
