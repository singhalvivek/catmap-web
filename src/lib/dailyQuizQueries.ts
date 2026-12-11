// dailyQuizQueries — server-side functions: fetch or pick the day's quiz, grade attempt, retrieve result
import { ObjectId, type Db } from "mongodb";
import { getDb } from "./mongodb";
import { dayNumber, pickForDay } from "./dailyPool";
import { DAILY_CHALLENGE_SECONDS, DAILY_ROTATION } from "@/constants/dailyChallenge";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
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
  subject: PyqSection;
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

  const quiz = await db.collection<QuizDoc>("daily_quizzes").findOne({ date });
  if (!quiz) return null;

  const questionDocs = await db
    .collection<QuestionDoc>("cracku_pyq_questions")
    .find({ _id: { $in: quiz.questionIds } })
    .toArray();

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

  let comprehension: { text: string; imageUrls: string[]; imagePositions?: number[] } | null = null;
  if (quiz.isComprehension && quiz.comprehensionId) {
    const comp = await db
      .collection<ComprehensionDoc>("cracku_pyq_comprehensions")
      .findOne({ _id: quiz.comprehensionId });
    if (comp) {
      comprehension = { text: comp.text, imageUrls: comp.imageUrls, imagePositions: comp.imagePositions };
    }
  }

  const questionTimeLimit = getQuestionTimeLimitSeconds();

  const questions = questionDocs.map((q, i) => ({
    questionId: q._id.toString(),
    order: i + 1,
    type: q.type,
    text: q.text,
    imageUrls: q.imageUrls,
    imagePositions: q.imagePositions,
    options: q.options
      ? q.options.map((o) => ({
          index: o.index,
          text: o.text ?? null,
          imageUrls: o.imageUrls,
        }))
      : null,
    timeLimitSeconds: questionTimeLimit,
    comprehension,
    explanation:
      opts.includeExplanation && q.explanation
        ? {
            text: q.explanation.text,
            imageUrls: q.explanation.imageUrls,
            imagePositions: q.explanation.imagePositions,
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
// Created once per process and non-fatally, as for daily_essays (see essayQueries).
let quizIndexReady: Promise<void> | null = null;
function ensureQuizIndex(db: Db): Promise<void> {
  quizIndexReady ??= db
    .collection("daily_quizzes")
    .createIndex({ date: 1 }, { unique: true })
    .then(() => undefined)
    .catch((err: unknown) => {
      console.error("[dailyQuizQueries] unique index on daily_quizzes.date NOT created; picks are race-prone:", err);
    });
  return quizIndexReady;
}

// Pool sizes change only when the pool is rebuilt, so one count per process is enough.
let poolSizes: Promise<Map<PyqSection, number>> | null = null;
function getPoolSizes(db: Db): Promise<Map<PyqSection, number>> {
  poolSizes ??= Promise.all(
    DAILY_ROTATION.map(async (s) => [s, await db.collection<PoolDoc>("daily_pool").countDocuments({ subject: s })] as const)
  ).then((pairs) => new Map(pairs));
  return poolSizes;
}

/**
 * Today's quiz, picking it from daily_pool and saving it on the first request of the day. A quiz already saved for
 * the date (hand-set or picked) is used as it is.
 *
 * Writes on a miss, so only ever call this with today's IST date: any other date would save a pick under that
 * day. Use `fetchDailyTest` everywhere else.
 */
export async function fetchOrPickDailyTest(
  date: string,
  opts: { includeExplanation?: boolean } = {}
): Promise<DailyTest | null> {
  const db = await getDb();
  if (!(await db.collection<QuizDoc>("daily_quizzes").findOne({ date }, { projection: { _id: 1 } }))) {
    await ensureQuizIndex(db);
    const sizes = await getPoolSizes(db);
    const pick = pickForDay(dayNumber(date), (s) => sizes.get(s) ?? 0);
    const unit = pick && (await db.collection<PoolDoc>("daily_pool").findOne({ subject: pick.subject, order: pick.order }));
    if (!unit) return null;
    try {
      await db.collection<Omit<QuizDoc, "_id">>("daily_quizzes").updateOne(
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
  }
  return fetchDailyTest(date, opts);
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

  const quiz = await db.collection<QuizDoc>("daily_quizzes").findOne({ date });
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
  const totalMarks = questionDocs.length * 3;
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
        marks = correct ? 3 : -1;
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
        marks = correct ? 3 : 0;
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
