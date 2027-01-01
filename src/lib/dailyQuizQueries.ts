// dailyQuizQueries — server-side functions: fetch or pick the day's quiz, grade attempt, retrieve result
import { ObjectId, type Db } from "mongodb";
import { unstable_cache } from "next/cache";
import { getDb } from "./mongodb";
import { deliveryUrls } from "./imageCdn";
import { ruleLinksForQuestion } from "@/app/cat-prep/lib/revision";
import { dayNumber, orderForDay, subjectForDay } from "./dailyPool";
import { DAILY_CHALLENGE_SECONDS, DAILY_MARKS, DAILY_POOL_COLLECTION, DAILY_QUIZZES_COLLECTION } from "@/constants/dailyChallenge";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import type { CatSection } from "@/app/cat-prep/models/pyq";
import type {
  DailyTest,
  DailyChallengeResult,
  SerializedDailyChallengeResult,
  QuestionResponse,
} from "@/app/cat-prep/models/dailyChallenge";

// ---- MongoDB document types ----

type QuizDoc = {
  _id: ObjectId;
  date: string;
  subject: string;
  isComprehension: boolean;
  comprehensionId?: ObjectId;
  questionIds: ObjectId[];
  // Set on quizzes picked from daily_pool; absent on hand-set ones.
  sourceSlugs?: string[];
  poolOrder?: number;
};

// A unit written by scripts/build-daily-pool.mjs.
type PoolDoc = {
  _id: ObjectId;
  subject: CatSection;
  kind: string;
  order: number;
  questionIds: ObjectId[];
  comprehensionId: ObjectId | null;
  sourceSlugs: string[];
};

type QuestionDoc = {
  _id: ObjectId;
  type: "mcq" | "tita";
  text: string;
  imageUrls: string[];
  imagePositions?: number[];
  options?: { index: number; text: string; imageUrls: string[] }[];
  correctOptionIndex?: number;
  correctAnswer?: string;
  explanation?: { text: string | null; imageUrls: string[]; imagePositions?: number[] };
  comprehension_id?: ObjectId;
};

type ComprehensionDoc = {
  _id: ObjectId;
  text: string;
  imageUrls: string[];
  imagePositions?: number[];
};

// Stored attempt — includes full result object for easy retrieval
type AttemptDoc = {
  _id: ObjectId;
  date: string;
  userId: string;
  score: number;
  totalQuestions: number;
  totalMarks: number;
  totalTimeSeconds: number;
  createdAt: Date;
  result: SerializedDailyChallengeResult;
};

// Short enough that a hand-fixed quiz (or a re-scrape that renumbers its questions) reaches the page the same day,
// long enough that the page almost never waits on the database.
const DAILY_TEST_CACHE_SECONDS = 15 * 60;

// ---- Time limit helpers ----

function getQuestionTimeLimitSeconds(): number | null {
  const raw = process.env.DAILY_CHALLENGE_QUESTION_TIME_SECONDS;
  const n = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : null;
}

// ---- Public API ----

/**
 * Fetch today's quiz from MongoDB and return a DailyTest (without correct answers).
 * Returns null when no quiz is scheduled for the given date.
 *
 * Pass `{ includeExplanation: true }` on the post-attempt review path so each
 * question carries its explanation (text + images). It's omitted by default so the
 * live-test fetch never ships explanations to an in-progress attempt.
 */
export async function fetchDailyTest(
  date: string,
  opts: { includeExplanation?: boolean } = {}
): Promise<DailyTest | null> {
  const db = await getDb();
  const quiz = await db.collection<QuizDoc>(DAILY_QUIZZES_COLLECTION).findOne({ date });
  return quiz ? buildDailyTest(db, quiz, opts) : null;
}

async function buildDailyTest(
  db: Db,
  quiz: QuizDoc,
  opts: { includeExplanation?: boolean }
): Promise<DailyTest | null> {
  const { date } = quiz;
  // Questions and passage in parallel: each Mongo round trip is the bulk of this page's server time.
  const [questionDocs, comp] = await Promise.all([
    db.collection<QuestionDoc>("cracku_pyq_questions").find({ _id: { $in: quiz.questionIds } }).toArray(),
    quiz.isComprehension && quiz.comprehensionId
      ? db.collection<ComprehensionDoc>("cracku_pyq_comprehensions").findOne({ _id: quiz.comprehensionId })
      : Promise.resolve(null),
  ]);

  // Treat a quiz with no resolvable questions as "no challenge today" rather than
  // returning an empty test (an empty question set crashes the test player).
  if (questionDocs.length === 0) return null;

  // Sort questions to match the order declared in questionIds
  const questionOrder = new Map(
    quiz.questionIds.map((id, i) => [id.toString(), i])
  );
  questionDocs.sort(
    (a, b) =>
      (questionOrder.get(a._id.toString()) ?? 0) -
      (questionOrder.get(b._id.toString()) ?? 0)
  );

  const comprehension = comp
    ? { text: comp.text, imageUrls: deliveryUrls(comp.imageUrls), imagePositions: comp.imagePositions }
    : null;

  const questionTimeLimit = getQuestionTimeLimitSeconds();

  const questions = questionDocs.map((q, i) => ({
    questionId: q._id.toString(),
    order: i + 1,
    type: q.type,
    text: q.text,
    imageUrls: deliveryUrls(q.imageUrls),
    imagePositions: q.imagePositions,
    options: q.options
      ? q.options.map((o) => ({
          index: o.index,
          text: o.text ?? null,
          imageUrls: deliveryUrls(o.imageUrls),
        }))
      : null,
    timeLimitSeconds: questionTimeLimit,
    comprehension,
    explanation:
      opts.includeExplanation && q.explanation
        ? {
            text: q.explanation.text,
            imageUrls: deliveryUrls(q.explanation.imageUrls),
            imagePositions: q.explanation.imagePositions,
            concepts: ruleLinksForQuestion(q._id.toString()),
          }
        : undefined,
  }));

  return {
    testId: date,
    source: sourceLabel(quiz.sourceSlugs),
    sections: [
      {
        name: quiz.subject,
        timeLimitSeconds: DAILY_CHALLENGE_SECONDS,
        questions,
      },
    ],
  };
}

/** "CAT 2004", or "CAT 1998 · 2005 · 2018" for a day drawn from several papers; null for a hand-set quiz. */
function sourceLabel(slugs: string[] | undefined): string | null {
  if (!slugs || slugs.length === 0) return null;
  const years = [...new Set(slugs.map((s) => PYQ_PAPERS.find((p) => p.slug === s)?.examYear).filter((y): y is number => !!y))];
  if (years.length === 0) return null;
  return `CAT ${years.sort((a, b) => a - b).join(" · ")}`;
}

// The unique index makes the upsert below race-safe: without it, two first visitors of the day could both insert.
// Created once per process and non-fatally: a pre-existing duplicate must not take the page down.
let quizIndexReady: Promise<void> | null = null;
function ensureQuizIndex(db: Db): Promise<void> {
  quizIndexReady ??= db
    .collection(DAILY_QUIZZES_COLLECTION)
    .createIndex({ date: 1 }, { unique: true })
    .then(() => undefined)
    .catch((err: unknown) => {
      console.error("[dailyQuizQueries] unique index on daily_quizzes.date NOT created; picks are race-prone:", err);
      quizIndexReady = null; // try again on the next pick rather than for the rest of this process's life
    });
  return quizIndexReady;
}

// How many units further on a pick may look when a unit no longer matches the question bank.
const MAX_PICK_TRIES = 5;

// A unit is usable only while every question (and its passage) still exists: a re-scrape gives questions new ids,
// and a day saved with missing ones would serve half a passage, or nothing, for good.
async function isUnitIntact(db: Db, unit: PoolDoc): Promise<boolean> {
  const found = await db.collection<QuestionDoc>("cracku_pyq_questions").countDocuments({ _id: { $in: unit.questionIds } });
  if (found !== unit.questionIds.length) return false;
  return !unit.comprehensionId
    || (await db.collection<ComprehensionDoc>("cracku_pyq_comprehensions").countDocuments({ _id: unit.comprehensionId })) === 1;
}

// The day's unit. The pool is counted on every pick (once a day per date, so it costs nothing), never cached: a
// cached size outlives a rebuild of the pool, or a first request that came while it was empty.
async function pickUnit(db: Db, date: string): Promise<PoolDoc | null> {
  const pool = db.collection<PoolDoc>(DAILY_POOL_COLLECTION);
  const day = dayNumber(date);
  const subject = subjectForDay(day);
  const size = await pool.countDocuments({ subject });
  const first = orderForDay(day, size);
  if (first === null) return null;
  // Stand-ins come from the far end of the pool, not first + 1: that is the subject's next day's own unit, which
  // would then be served twice in a row.
  const candidates = [first, ...Array.from({ length: MAX_PICK_TRIES - 1 }, (_, k) => size - 1 - k)]
    .filter((order, i, all) => order >= 0 && all.indexOf(order) === i);
  for (const order of candidates) {
    const unit = await pool.findOne({ subject, order });
    if (unit && (await isUnitIntact(db, unit))) return unit;
    console.error(`[dailyQuizQueries] daily_pool ${subject} #${order} is missing or out of date; trying another unit`);
  }
  return null;
}

/**
 * Today's quiz, picking it from daily_pool and saving it on the first request of the day. A quiz already saved for
 * the date (hand-set or picked) is used as it is.
 *
 * Writes on a miss, so only ever call this with today's IST date: any other date would save a pick under that
 * day. Use `fetchDailyTest` everywhere else; callers go through `getTodaysDailyTest`.
 */
async function fetchOrPickDailyTest(date: string): Promise<DailyTest | null> {
  const db = await getDb();
  const saved = await db.collection<QuizDoc>(DAILY_QUIZZES_COLLECTION).findOne({ date });
  if (saved) return buildDailyTest(db, saved, {});

  await ensureQuizIndex(db);
  const unit = await pickUnit(db, date);
  if (!unit) return null;
  try {
    await db.collection<Omit<QuizDoc, "_id">>(DAILY_QUIZZES_COLLECTION).updateOne(
      { date },
      {
        $setOnInsert: {
          date,
          subject: unit.subject,
          isComprehension: unit.comprehensionId !== null,
          ...(unit.comprehensionId ? { comprehensionId: unit.comprehensionId } : {}),
          questionIds: unit.questionIds,
          sourceSlugs: unit.sourceSlugs,
          poolOrder: unit.order,
        },
      },
      { upsert: true }
    );
  } catch (err) {
    // Another request inserted between the read and the write: use theirs.
    if ((err as { code?: number }).code !== 11000) throw err;
  }
  return fetchDailyTest(date);
}

// unstable_cache never stores a throw, so "no challenge today" is retried by the next visit instead of being
// cached for the day.
class NoDailyTestError extends Error {}

// A saved quiz rarely changes, so the page reads the database at most once per cache window. Keyed by date.
const cachedTodaysTest = unstable_cache(
  async (date: string): Promise<DailyTest> => {
    const test = await fetchOrPickDailyTest(date);
    if (!test) throw new NoDailyTestError();
    return test;
  },
  ["daily-test"],
  { revalidate: DAILY_TEST_CACHE_SECONDS }
);

/** Today's quiz (no explanations) from the data cache; same contract as `fetchOrPickDailyTest`. */
export async function getTodaysDailyTest(date: string): Promise<DailyTest | null> {
  try {
    return await cachedTodaysTest(date);
  } catch (err) {
    if (err instanceof NoDailyTestError) return null;
    throw err;
  }
}

/**
 * Grade the user's answers, save the attempt to MongoDB, and return the full result.
 * Throws if the attempt already exists (duplicate submission).
 */
export async function gradeAndSaveAttempt(params: {
  date: string;
  uid: string;
  responses: Record<string, number | null>;
  timings: Record<string, number>;
  totalTimeSeconds: number;
}): Promise<DailyChallengeResult> {
  const { date, uid, responses, timings, totalTimeSeconds } = params;
  const db = await getDb();

  // Guard: reject duplicate attempts
  const existing = await db
    .collection<AttemptDoc>("quiz_attempts")
    .findOne({ date, userId: uid }, { projection: { _id: 1 } });
  if (existing) throw new DuplicateAttemptError();

  const quiz = await db.collection<QuizDoc>(DAILY_QUIZZES_COLLECTION).findOne({ date });
  if (!quiz) throw new Error(`No quiz found for date: ${date}`);

  const questionDocs = await db
    .collection<QuestionDoc>("cracku_pyq_questions")
    .find({ _id: { $in: quiz.questionIds } })
    .toArray();

  const questionOrder = new Map(
    quiz.questionIds.map((id, i) => [id.toString(), i])
  );
  questionDocs.sort(
    (a, b) =>
      (questionOrder.get(a._id.toString()) ?? 0) -
      (questionOrder.get(b._id.toString()) ?? 0)
  );

  // Grade
  let totalScore = 0;
  const totalMarks = questionDocs.length * DAILY_MARKS.correct;
  const sectionResponses: Record<string, QuestionResponse> = {};

  for (const q of questionDocs) {
    const qid = q._id.toString();
    const given = responses[qid] ?? null;
    let correct = false;
    let marks = 0;
    let correctAnswer: number | null = null;

    if (q.type === "mcq") {
      correctAnswer =
        q.correctOptionIndex !== undefined ? q.correctOptionIndex : null;
      if (given !== null && correctAnswer !== null) {
        correct = given === correctAnswer;
        marks = correct ? DAILY_MARKS.correct : DAILY_MARKS.wrongMcq;
      }
    } else {
      // TITA — correctAnswer stored as string in DB; compare rounded to 2dp
      const expectedNum =
        q.correctAnswer != null ? parseFloat(q.correctAnswer) : null;
      correctAnswer = expectedNum;
      if (given !== null && expectedNum !== null) {
        const g = Math.round(given * 100) / 100;
        const e = Math.round(expectedNum * 100) / 100;
        correct = g === e;
        marks = correct ? DAILY_MARKS.correct : DAILY_MARKS.wrongTita;
      }
    }

    totalScore += marks;
    sectionResponses[qid] = {
      type: q.type,
      given,
      correct,
      marks,
      correctAnswer,
      timeSpentSeconds: timings[qid] ?? 0,
    };
  }

  const completedAt = new Date();

  const result: DailyChallengeResult = {
    testId: date,
    score: totalScore,
    totalMarks,
    totalTimeSeconds,
    completedAt,
    sections: [
      {
        name: quiz.subject,
        score: totalScore,
        totalMarks,
        responses: sectionResponses,
      },
    ],
  };

  await db.collection("quiz_attempts").insertOne({
    date,
    userId: uid,
    score: totalScore,
    totalQuestions: questionDocs.length,
    totalMarks,
    totalTimeSeconds,
    createdAt: completedAt,
    result: { ...result, completedAt: completedAt.toISOString() },
  });

  return result;
}

/**
 * Retrieve a stored attempt result from MongoDB. Returns null if not found.
 */
export async function getStoredResult(
  uid: string,
  date: string
): Promise<DailyChallengeResult | null> {
  const db = await getDb();
  const doc = await db
    .collection<AttemptDoc>("quiz_attempts")
    .findOne({ date, userId: uid });
  if (!doc) return null;

  return { ...doc.result, completedAt: new Date(doc.result.completedAt) };
}

export class DuplicateAttemptError extends Error {
  constructor() {
    super("Attempt already submitted for this date.");
    this.name = "DuplicateAttemptError";
  }
}
