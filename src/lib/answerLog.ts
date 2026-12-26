// answerLog — server-side writes and reads of answer_log, the one place every graded answer on the site lands for the personal plan
//
// Practice answers arrive from the players as (storage key, question number, given answer); the server finds
// the question, grades it and files it under a learner topic, so nothing the browser says about correctness
// is trusted. Mock and daily-set answers are written by their own graders after the attempt is saved.
import { ObjectId, type AnyBulkWriteOperation, type Db } from "mongodb";
import { getDb } from "./mongodb";
import { answersMatch, NO_ANSWER_SENTINEL } from "./answerMatch";
import { MAX_TIME_SEC } from "./answerReportInput";
import { letterFromIndex } from "./pyqPresentation";
import { fetchQuestionStats } from "./questionStats";
import { parsePracticeSetKey, practiceSetTopic, pyqQuestionTopic, type PracticeSet } from "./learnerTopicMap";
import { REVIEW_SOURCE, reviewKey } from "./reviews";
import type { AnswerLogEntry, AnswerSource, PracticeAnswerReport, ReviewCard } from "@/app/cat-prep/models/learner";
import type { PyqQuestionType, PyqSection } from "@/app/cat-prep/models/pyq";
import { BAND_DIFFICULTY, type DifficultyBand } from "@/constants/plan";
import {
  PRACTICE_DILR_SETS_COLLECTION,
  PRACTICE_QUESTIONS_COLLECTION,
  PRACTICE_RCS_COLLECTION,
  PYQ_ATTEMPTS_COLLECTION,
  PYQ_QUESTIONS_COLLECTION,
  PYQ_SECTION_ATTEMPTS_COLLECTION,
  QUIZ_ATTEMPTS_COLLECTION,
  ANSWER_LOG_COLLECTION,
  LEARNER_META_COLLECTION,
} from "@/constants/collections";
import type { QuestionStats } from "@/app/cat-prep/models/analysis";
import type { QuestionResponse } from "@/app/cat-prep/models/dailyChallenge";

// ---- Difficulty on the Rasch scale ----

const bandDifficulty = (band: string | undefined) => (band && band in BAND_DIFFICULTY ? BAND_DIFFICULTY[band as DifficultyBand] : 0);
const DIFFICULTY_LIMIT = 3;

/** −logit of the crowd's accuracy when there is one, else the band's step, else 0. */
export function difficultyFrom(stats: Pick<QuestionStats, "crowdAccuracy" | "difficulty"> | null | undefined): number {
  const acc = stats?.crowdAccuracy;
  if (acc != null && acc > 0 && acc < 1) {
    const b = -Math.log(acc / (1 - acc));
    return Math.max(-DIFFICULTY_LIMIT, Math.min(DIFFICULTY_LIMIT, b));
  }
  return bandDifficulty(stats?.difficulty);
}

// ---- Resolving a practice set's questions ----

type ResolvedQuestion = { qid: string; key: string | null; topicKey: string | null; section: PyqSection; difficulty: number };

type PercentylQuestionDoc = { _id: ObjectId; question_number: number; difficulty: string; correct_answer: string | null; correct_text: string | null };
type PercentylSetDoc = { _id: ObjectId; level: string; questions: { number: number; correct_answer: string }[] };
type PyqQuestionDoc = {
  _id: ObjectId;
  questionNumber: number;
  section: PyqSection;
  type: PyqQuestionType;
  correctOptionIndex?: number | null;
  correctAnswer?: string | null;
  topics?: { slug: string }[];
};

const PRACTICE_SECTION: Record<"quant" | "varc", { db: string; section: PyqSection }> = {
  quant: { db: "Quant", section: "QA" },
  varc: { db: "VARC", section: "VARC" },
};

async function resolvePracticeSet(db: Db, set: PracticeSet, qNums: number[]): Promise<Map<number, ResolvedQuestion>> {
  const out = new Map<number, ResolvedQuestion>();
  const topicKey = practiceSetTopic(set);

  if (set.kind === "quant" || set.kind === "varc") {
    const { db: section, section: pyqSection } = PRACTICE_SECTION[set.kind];
    // VARC chapters are stored with topic equal to chapter; Quant's topic is a real grouping.
    const topic = set.kind === "quant" ? set.topicName : set.chapterName;
    const docs = await db
      .collection<PercentylQuestionDoc>(PRACTICE_QUESTIONS_COLLECTION)
      .find({ section, topic, chapter: set.chapterName, question_number: { $in: qNums } })
      .project<PercentylQuestionDoc>({ question_number: 1, difficulty: 1, correct_answer: 1, correct_text: 1 })
      .toArray();
    for (const d of docs) {
      out.set(d.question_number, {
        qid: d._id.toString(),
        key: d.correct_answer || d.correct_text || null,
        topicKey,
        section: pyqSection,
        difficulty: bandDifficulty(d.difficulty),
      });
    }
    return out;
  }

  if (set.kind === "varc_rc" || set.kind === "dilr") {
    const filter = set.kind === "varc_rc" ? { rc_number: set.rcNumber } : { chapter: set.chapterName, set_number: set.setNumber };
    const collection = set.kind === "varc_rc" ? PRACTICE_RCS_COLLECTION : PRACTICE_DILR_SETS_COLLECTION;
    const doc = await db
      .collection<PercentylSetDoc>(collection)
      .findOne(filter, { projection: { level: 1, "questions.number": 1, "questions.correct_answer": 1 } });
    if (!doc) return out;
    for (const q of doc.questions) {
      if (!qNums.includes(q.number)) continue;
      out.set(q.number, {
        qid: `${doc._id.toString()}#${q.number}`,
        key: q.correct_answer || null,
        topicKey,
        section: set.kind === "varc_rc" ? "VARC" : "DILR",
        difficulty: bandDifficulty(doc.level),
      });
    }
    return out;
  }

  const docs = await db
    .collection<PyqQuestionDoc>(PYQ_QUESTIONS_COLLECTION)
    .find({ paperSlug: set.paperSlug, questionNumber: { $in: qNums } })
    .project<PyqQuestionDoc>({ questionNumber: 1, section: 1, type: 1, correctOptionIndex: 1, correctAnswer: 1, topics: 1 })
    .toArray();
  const stats = await fetchQuestionStats(docs.map((d) => d._id.toString()));
  for (const d of docs) {
    const qid = d._id.toString();
    const key = d.type === "mcq" ? (d.correctOptionIndex != null ? letterFromIndex(d.correctOptionIndex) : null) : d.correctAnswer ?? null;
    out.set(d.questionNumber, {
      qid,
      key,
      topicKey: pyqQuestionTopic({ section: d.section, type: d.type, tagSlugs: (d.topics ?? []).map((t) => t.slug) }),
      section: d.section,
      difficulty: difficultyFrom(stats[qid]),
    });
  }
  return out;
}

// ---- Writes ----

let indexesReady: Promise<void> | null = null;

function ensureIndexes(db: Db): Promise<void> {
  indexesReady ??= db
    .collection(ANSWER_LOG_COLLECTION)
    .createIndexes([
      { key: { uid: 1, key: 1 }, name: "uid_key", unique: true },
      { key: { uid: 1, at: 1 }, name: "uid_at" },
    ])
    .then(() => undefined)
    .catch((err) => {
      indexesReady = null;
      throw err;
    });
  return indexesReady;
}

/** Insert-only: an entry already in the log for this user and key is never replaced. */
async function insertEntries(db: Db, entries: AnswerLogEntry[]): Promise<number> {
  if (entries.length === 0) return 0;
  await ensureIndexes(db);
  const ops: AnyBulkWriteOperation<AnswerLogEntry>[] = entries.map((e) => ({
    updateOne: { filter: { uid: e.uid, key: e.key }, update: { $setOnInsert: e }, upsert: true },
  }));
  const res = await db.collection<AnswerLogEntry>(ANSWER_LOG_COLLECTION).bulkWrite(ops, { ordered: false });
  return res.upsertedCount;
}

/**
 * Grades and logs checked practice answers. Answers to questions with no key, to unknown sets or to
 * questions that do not exist are skipped. Returns how many new entries were written.
 */
export async function recordPracticeAnswers(
  uid: string,
  reports: PracticeAnswerReport[],
  opts: { imported: boolean; now?: Date }
): Promise<number> {
  if (reports.length === 0) return 0;
  const db = await getDb();
  const now = opts.now ?? new Date();

  const bySet = new Map<string, PracticeAnswerReport[]>();
  for (const r of reports) bySet.set(r.setKey, [...(bySet.get(r.setKey) ?? []), r]);

  const resolvedSets = await Promise.all(
    [...bySet].map(async ([setKey, setReports]) => {
      const set = parsePracticeSetKey(setKey);
      return { setKey, setReports, resolved: set ? await resolvePracticeSet(db, set, setReports.map((r) => r.qNum)) : new Map<number, ResolvedQuestion>() };
    })
  );

  const entries: AnswerLogEntry[] = [];
  for (const { setKey, setReports, resolved } of resolvedSets) {
    for (const r of setReports) {
      const q = resolved.get(r.qNum);
      if (!q || !q.key || q.key === NO_ANSWER_SENTINEL || r.given === NO_ANSWER_SENTINEL) continue;
      entries.push({
        uid,
        key: `practice:${q.qid}`,
        source: "practice",
        setKey,
        qNum: r.qNum,
        qid: q.qid,
        topicKey: q.topicKey,
        section: q.section,
        correct: answersMatch(r.given, q.key),
        difficulty: q.difficulty,
        timeSec: opts.imported ? null : r.timeSec,
        imported: opts.imported,
        at: now,
      });
    }
  }
  return insertEntries(db, entries);
}

/**
 * Logs the attempted questions of a graded past-paper mock or daily set (skipped questions are not
 * answers). Called after the attempt is saved; a failure here is logged and never fails the submit.
 */
export async function recordGradedResponses(params: {
  uid: string;
  source: Exclude<AnswerSource, "practice">;
  setKey: string;
  responses: Record<string, QuestionResponse>;
  at: Date;
}): Promise<number> {
  const { uid, source, setKey, responses, at } = params;
  // A question with no key is graded wrong by the mock and daily graders; it says nothing about the student.
  const attempted = Object.entries(responses).filter(([qid, r]) => r.given !== null && r.correctAnswer !== null && ObjectId.isValid(qid));
  if (attempted.length === 0) return 0;

  const db = await getDb();
  const docs = await db
    .collection<PyqQuestionDoc>(PYQ_QUESTIONS_COLLECTION)
    .find({ _id: { $in: attempted.map(([qid]) => new ObjectId(qid)) } })
    .project<PyqQuestionDoc>({ questionNumber: 1, section: 1, type: 1, topics: 1 })
    .toArray();
  const byId = new Map(docs.map((d) => [d._id.toString(), d]));
  const stats = await fetchQuestionStats([...byId.keys()]);

  const entries: AnswerLogEntry[] = attempted.flatMap(([qid, r]) => {
    const d = byId.get(qid);
    if (!d) return [];
    return [{
      uid,
      key: `${source}:${setKey}:${qid}`,
      source,
      setKey,
      qNum: d.questionNumber,
      qid,
      topicKey: pyqQuestionTopic({ section: d.section, type: d.type, tagSlugs: (d.topics ?? []).map((t) => t.slug) }),
      section: d.section,
      correct: r.correct,
      difficulty: difficultyFrom(stats[qid]),
      timeSec: r.timeSpentSeconds > 0 ? Math.min(MAX_TIME_SEC, Math.round(r.timeSpentSeconds)) : null,
      imported: false,
      at,
    }];
  });
  return insertEntries(db, entries);
}

/** Never lets a logging failure reach the caller: the attempt it describes is already saved. */
export async function recordGradedResponsesSafely(params: Parameters<typeof recordGradedResponses>[0]): Promise<void> {
  try {
    await recordGradedResponses(params);
  } catch (err) {
    console.error("[answerLog] could not log graded responses", err);
  }
}

/**
 * Grades and logs one spaced re-try of a due card. The question is found and graded the way a checked
 * practice answer is: a past-paper card's setKey is its paper slug, which resolves as a practice set too,
 * and an option letter or a rounded number matches exactly when the mock's index or number would.
 * Returns null when the question or its key can no longer be found.
 */
export async function recordReviewAnswer(params: {
  uid: string;
  card: ReviewCard;
  given: string;
  timeSec: number | null;
  now: Date;
}): Promise<{ correct: boolean; key: string } | null> {
  const { uid, card, given, timeSec, now } = params;
  const set = parsePracticeSetKey(card.setKey);
  if (!set || card.qNum === null) return null;
  const db = await getDb();
  const q = (await resolvePracticeSet(db, set, [card.qNum])).get(card.qNum);
  if (!q || q.qid !== card.qid || !q.key || q.key === NO_ANSWER_SENTINEL) return null;

  const correct = answersMatch(given, q.key);
  await insertEntries(db, [{
    uid,
    key: reviewKey(card.qid, card.retries + 1),
    source: REVIEW_SOURCE,
    setKey: card.setKey,
    qNum: card.qNum,
    qid: card.qid,
    topicKey: card.topicKey,
    section: card.section,
    correct,
    difficulty: card.difficulty,
    timeSec,
    imported: false,
    at: now,
  }]);
  return { correct, key: q.key };
}

// ---- One-time backfill of attempts made before the log existed ----

type StoredAttempt = { createdAt: Date; result?: { sections?: { responses: Record<string, QuestionResponse> }[] } };

/**
 * Copies this user's saved mocks and daily sets into the log once. Safe to repeat: keys are unique and
 * inserts never overwrite, so a second run (two tabs at once) writes nothing new.
 */
export async function backfillAttemptsOnce(uid: string): Promise<void> {
  const db = await getDb();
  const meta = db.collection<{ _id: string; attemptsBackfilledAt: Date }>(LEARNER_META_COLLECTION);
  if (await meta.findOne({ _id: uid })) return;

  const mocks = await db
    .collection<StoredAttempt & { paperSlug: string }>(PYQ_ATTEMPTS_COLLECTION)
    .find({ userId: uid }, { projection: { paperSlug: 1, createdAt: 1, "result.sections.responses": 1 } })
    .toArray();
  for (const m of mocks) {
    const responses = Object.assign({}, ...(m.result?.sections ?? []).map((s) => s.responses));
    await recordGradedResponses({ uid, source: "pyq_mock", setKey: m.paperSlug, responses, at: m.createdAt });
  }

  const dailies = await db
    .collection<StoredAttempt & { date: string }>(QUIZ_ATTEMPTS_COLLECTION)
    .find({ userId: uid }, { projection: { date: 1, createdAt: 1, "result.sections.responses": 1 } })
    .toArray();
  for (const d of dailies) {
    const responses = Object.assign({}, ...(d.result?.sections ?? []).map((s) => s.responses));
    await recordGradedResponses({ uid, source: "daily", setKey: d.date, responses, at: d.createdAt });
  }

  await meta.updateOne({ _id: uid }, { $set: { attemptsBackfilledAt: new Date() } }, { upsert: true });
}

// ---- Reads ----

const LOG_READ_LIMIT = 20000;

/** This user's answers, oldest first; past the limit, the newest are the ones kept. */
export async function fetchAnswerLog(uid: string): Promise<AnswerLogEntry[]> {
  const db = await getDb();
  const newestFirst = await db
    .collection<AnswerLogEntry>(ANSWER_LOG_COLLECTION)
    .find({ uid }, { projection: { _id: 0 } })
    .sort({ at: -1 })
    .limit(LOG_READ_LIMIT)
    .toArray();
  return newestFirst.reverse();
}

/** Paper slugs this user has answered anything from, in practice, a mock or a sectional, so a starting test can be one they have not seen. */
export async function fetchSeenPaperSlugs(uid: string): Promise<Set<string>> {
  const db = await getDb();
  const [practiced, mocked, sectioned] = await Promise.all([
    db.collection<AnswerLogEntry>(ANSWER_LOG_COLLECTION).distinct("setKey", { uid, source: "practice" }),
    db.collection(PYQ_ATTEMPTS_COLLECTION).distinct("paperSlug", { userId: uid }),
    db.collection(PYQ_SECTION_ATTEMPTS_COLLECTION).distinct("paperSlug", { userId: uid }),
  ]);
  return new Set([...practiced, ...mocked, ...sectioned].map(String));
}
