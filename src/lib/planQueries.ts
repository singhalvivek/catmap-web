// planQueries — server-side reads and writes behind the personal plan: settings, topic weights from real papers, the starting sectionals, the student's mocks, coverage, re-tries and pace
import { unstable_cache } from "next/cache";
import { getDb } from "./mongodb";
import { backfillAttemptsOnce, fetchAnswerLog, fetchSeenPaperSlugs } from "./answerLog";
import { buildLearnerState } from "./learnerModel";
import { buildGoalPlan, estimateCurrentMarks, type GoalInputs, type TopicWeight } from "./goalEngine";
import { calibrateEntries, calibratedBand, fetchCohortStats, learnedHours, studentPace, type CohortStats } from "./cohortStats";
import { showableDue } from "./reviewQueries";
import { fetchTopicLearning } from "./learningQueries";
import { topicsWithExample } from "./workedExample";
import { fetchPyqQuestionPlaces } from "./pyqQueries";
import { buildUpNext, topicPracticeHref, type PracticeCoverage } from "./upNext";
import { parsePracticeSetKey, practiceChapterStorageKey, pyqQuestionTopic } from "./learnerTopicMap";
import { fetchDilrSetNumbersByChapter } from "./practiceQueries";
import { adoptLegacyTarget, getProfileDoc, saveTargetPercentile } from "./userProfileQueries";
import type { VerifiedUser } from "./verifyIdToken";
import { dateIST, daysBetween } from "./dateIST";
import { cleanPickedTopics, examDateFor, type PlanSettingsPatch } from "./planSettingsInput";
import { mockPageHref } from "./mockScope";
import { pathMarksOn } from "./progressPath";
import { PYQ_PAPERS, getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { BAND_DIFFICULTY, MOCK_FROM_DAYS, PLAN_WEIGHT_YEARS, type DifficultyBand } from "@/constants/plan";
import {
  PRACTICE_QUESTIONS_COLLECTION,
  PRACTICE_RCS_COLLECTION,
  PYQ_ATTEMPTS_COLLECTION,
  PYQ_QUESTIONS_COLLECTION,
  PYQ_SECTION_ATTEMPTS_COLLECTION,
  STUDY_PLANS_COLLECTION,
} from "@/constants/collections";
import { PLAN_STRATEGIES } from "@/app/cat-prep/models/learner";
import { getLearnerTopic } from "@/constants/learnerTopics";
import type {
  AnswerLogEntry,
  Baseline,
  DoneToday,
  GoalPlan,
  MyPlanResponse,
  PlanSettings,
  SectionEvidence,
  LearnerState,
  ProgressTrack,
} from "@/app/cat-prep/models/learner";
import { SECTIONS } from "./learnerModel";
import type { PyqQuestionType, PyqSection } from "@/app/cat-prep/models/pyq";

const DAY_SECONDS = 86400;

/** The plan's own record: when it began and the approach chosen. The goal lives on the profile (older plans kept it here). */
type PlanDoc = {
  uid: string;
  strategy: PlanSettings["strategy"];
  /** Exactly what the student ticked for "custom"; kept when they switch back to a preset. */
  pickedTopics?: string[];
  targetPercentile?: number;
  createdAt: Date;
  updatedAt: Date;
};

let plansIndexReady: Promise<void> | null = null;

/** One plan per user: the unique index makes two first saves at once update one document. */
async function plans() {
  const db = await getDb();
  const collection = db.collection<PlanDoc>(STUDY_PLANS_COLLECTION);
  plansIndexReady ??= collection
    .createIndex({ uid: 1 }, { unique: true, name: "uid_unique" })
    .then(() => undefined)
    .catch((err) => {
      plansIndexReady = null;
      throw err;
    });
  await plansIndexReady;
  return collection;
}

// ---- Settings ----

export async function getPlanSettings(uid: string): Promise<PlanSettings | null> {
  return (await fetchPlan(uid))?.settings ?? null;
}

/** The settings and the day the plan began, which the progress path starts from. No goal, no plan. */
async function fetchPlan(uid: string): Promise<{ settings: PlanSettings; startedAt: Date } | null> {
  const [profile, doc] = await Promise.all([getProfileDoc(uid).catch(() => null), (await plans()).findOne({ uid })]);
  const targetPercentile = profile?.targetPercentile ?? doc?.targetPercentile;
  if (targetPercentile === undefined) return null;
  // A goal from before it lived on the profile: copy it there, so the profile page shows and edits the same goal.
  if (profile && profile.targetPercentile === undefined) {
    await adoptLegacyTarget(uid, targetPercentile).catch((err) => console.error("[planQueries] goal not copied to profile", err));
  }
  const pickedTopics = cleanPickedTopics(doc?.pickedTopics ?? []) ?? [];
  // A plan saved before the strategy became a choice after the sectionals may hold a value that no longer exists; own
  // chapters with none left (a chapter renamed away) fall back to the suggested ones.
  const stored = doc && (PLAN_STRATEGIES as readonly unknown[]).includes(doc.strategy) ? doc.strategy : null;
  const strategy = stored === "custom" && pickedTopics.length === 0 ? "selective" : stored;
  return { settings: { targetPercentile, strategy, pickedTopics: pickedTopics.length > 0 ? pickedTopics : null }, startedAt: doc?.createdAt ?? new Date() };
}

/**
 * Applies a change to the settings: the goal goes on the profile, the approach on the plan. The plan's record is
 * started with its goal; an approach with no goal yet is refused (returns false).
 */
export async function savePlanSettings(user: VerifiedUser, patch: PlanSettingsPatch): Promise<boolean> {
  const now = new Date();
  const collection = await plans();
  const existing = await fetchPlan(user.uid);
  if (patch.targetPercentile !== undefined) {
    await saveTargetPercentile(user, patch.targetPercentile);
  } else if (!existing) {
    return false;
  }
  // "My own chapters" needs chapters: picked now, or kept from before.
  if (patch.strategy === "custom" && !patch.pickedTopics && !existing?.settings.pickedTopics) return false;
  await collection.updateOne(
    { uid: user.uid },
    {
      $set: { updatedAt: now, ...(patch.strategy ? { strategy: patch.strategy } : {}), ...(patch.pickedTopics ? { pickedTopics: patch.pickedTopics } : {}) },
      $setOnInsert: { uid: user.uid, createdAt: now, ...(patch.strategy ? {} : { strategy: null }) },
    },
    { upsert: true }
  );
  return true;
}

/** The next CAT: the profile's target year when it is still ahead. */
async function examDate(uid: string, today: string): Promise<string> {
  const profile = await getProfileDoc(uid).catch(() => null);
  return examDateFor(today, profile?.targetYear ?? null);
}

// ---- Content facts, shared by every student and cached ----



type WeightDoc = { section: PyqSection; type: PyqQuestionType; topics?: { slug: string }[] };

/** Questions per paper and MCQ share for each learner topic, counted over the latest exam years. */
export const fetchTopicWeights = unstable_cache(
  async (): Promise<Record<string, TopicWeight>> => {
    const papers = PYQ_PAPERS.filter((p) => PLAN_WEIGHT_YEARS.includes(p.examYear)).map((p) => p.slug);
    const db = await getDb();
    const docs = await db
      .collection<WeightDoc>(PYQ_QUESTIONS_COLLECTION)
      .find({ paperSlug: { $in: papers } }, { projection: { section: 1, type: 1, "topics.slug": 1 } })
      .toArray();
    const tally = new Map<string, { n: number; mcq: number }>();
    for (const d of docs) {
      const key = pyqQuestionTopic({ section: d.section, type: d.type, tagSlugs: (d.topics ?? []).map((t) => t.slug) });
      if (!key) continue;
      const t = tally.get(key) ?? { n: 0, mcq: 0 };
      t.n += 1;
      if (d.type === "mcq") t.mcq += 1;
      tally.set(key, t);
    }
    return Object.fromEntries(
      [...tally].map(([key, t]) => [key, { perPaper: t.n / Math.max(1, papers.length), mcqShare: t.n > 0 ? t.mcq / t.n : 1 }])
    );
  },
  ["plan-topic-weights"],
  { revalidate: DAY_SECONDS }
);

type KeylessDoc = { section: string; topic: string; chapter: string; question_number: number };
type LevelDoc = KeylessDoc & { difficulty?: string };
const NO_KEY = { $in: [null, ""] };

const fetchPracticeInventory = unstable_cache(
  async (): Promise<Pick<PracticeCoverage, "rcNumbers" | "dilrSetsByChapter" | "keylessBySet" | "difficultyBySet">> => {
    const db = await getDb();
    const rcNumbers = ((await db.collection(PRACTICE_RCS_COLLECTION).distinct("rc_number")) as number[]).sort((a, b) => a - b);
    const byName = await fetchDilrSetNumbersByChapter();
    const chapters = PRACTICE_SUBJECTS.find((s) => s.section === "DILR")?.topics.flatMap((t) => t.chapters) ?? [];
    const dilrSetsByChapter = Object.fromEntries(chapters.map((c) => [c.slug, byName.get(c.name) ?? []]));

    const keyless = await db
      .collection<KeylessDoc>(PRACTICE_QUESTIONS_COLLECTION)
      .find({ correct_answer: NO_KEY, correct_text: NO_KEY }, { projection: { section: 1, topic: 1, chapter: 1, question_number: 1 } })
      .toArray();
    const keylessBySet: Record<string, number[]> = {};
    for (const d of keyless) {
      const key = practiceChapterStorageKey(d.section, d.topic, d.chapter);
      if (key) (keylessBySet[key] ??= []).push(d.question_number);
    }

    const levels = await db
      .collection<LevelDoc>(PRACTICE_QUESTIONS_COLLECTION)
      .find({ difficulty: { $in: Object.keys(BAND_DIFFICULTY) } }, { projection: { section: 1, topic: 1, chapter: 1, question_number: 1, difficulty: 1 } })
      .toArray();
    const difficultyBySet: Record<string, Record<number, number>> = {};
    for (const d of levels) {
      const key = practiceChapterStorageKey(d.section, d.topic, d.chapter);
      if (key && d.difficulty && d.difficulty in BAND_DIFFICULTY) (difficultyBySet[key] ??= {})[d.question_number] = BAND_DIFFICULTY[d.difficulty as DifficultyBand];
    }
    return { rcNumbers, dilrSetsByChapter, keylessBySet, difficultyBySet };
  },
  ["plan-practice-inventory-v2"],
  { revalidate: DAY_SECONDS }
);

// ---- This student ----

type SectionScore = { name: PyqSection; score: number; totalMarks: number };
type MockAttemptDoc = { paperSlug: string; createdAt: Date; result: { sections: SectionScore[] } };
type SectionAttemptDoc = { paperSlug: string; section: PyqSection; createdAt: Date; score: number; totalMarks: number };

const ATTEMPT_LIMIT = 50;

type TimedResults = {
  /** Every recent timed result, by section, newest first: sectionals and full mocks' sections. */
  evidence: SectionEvidence[];
  /** Sectionals taken, newest first. */
  sectionals: SectionAttemptDoc[];
  /** The latest full mock, for spotting one taken today. */
  latestMock: { paperSlug: string; at: Date } | null;
};

async function fetchTimedResults(uid: string): Promise<TimedResults> {
  const db = await getDb();
  const [mocks, sectionals] = await Promise.all([
    db
      .collection<MockAttemptDoc>(PYQ_ATTEMPTS_COLLECTION)
      .find({ userId: uid }, { projection: { paperSlug: 1, createdAt: 1, "result.sections.name": 1, "result.sections.score": 1, "result.sections.totalMarks": 1 } })
      .sort({ createdAt: -1 })
      .limit(ATTEMPT_LIMIT)
      .toArray(),
    db
      .collection<SectionAttemptDoc>(PYQ_SECTION_ATTEMPTS_COLLECTION)
      .find({ userId: uid }, { projection: { paperSlug: 1, section: 1, createdAt: 1, score: 1, totalMarks: 1 } })
      .sort({ createdAt: -1 })
      .limit(ATTEMPT_LIMIT)
      .toArray(),
  ]);

  const evidence: SectionEvidence[] = [
    ...mocks.flatMap((m) => (m.result?.sections ?? []).map((s) => ({ section: s.name, score: s.score, totalMarks: s.totalMarks, at: m.createdAt.toISOString() }))),
    ...sectionals.map((s) => ({ section: s.section, score: s.score, totalMarks: s.totalMarks, at: s.createdAt.toISOString() })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const latestMock = mocks[0] ? { paperSlug: mocks[0].paperSlug, at: mocks[0].createdAt } : null;
  return { evidence, sectionals, latestMock };
}

function coverageFrom(entries: AnswerLogEntry[]): Pick<PracticeCoverage, "answeredBySet" | "lastSetKey" | "lastQNum" | "lastSessionAnswers"> {
  const answeredBySet: Record<string, number[]> = {};
  let last: AnswerLogEntry | null = null;
  for (const e of entries) {
    if (e.source !== "practice" || e.qNum === null) continue;
    (answeredBySet[e.setKey] ??= []).push(e.qNum);
    if (!e.imported) last = e;
  }
  if (!last) return { answeredBySet, lastSetKey: null, lastQNum: null, lastSessionAnswers: 0 };
  const day = dateIST(last.at);
  const setKey = last.setKey;
  const lastSessionAnswers = entries.filter((e) => e.source === "practice" && !e.imported && e.setKey === setKey && dateIST(e.at) === day).length;
  return { answeredBySet, lastSetKey: setKey, lastQNum: last.qNum, lastSessionAnswers };
}

// ---- Progress, measured as it would have been on each past day ----

/**
 * Each tested section's learner model just after its latest test, and the new questions answered in that section
 * since: the practice-since estimate judges the second against the first.
 */
function sinceTests(entries: AnswerLogEntry[], evidence: SectionEvidence[], modelAt: ModelAt): Pick<GoalInputs, "learnerAtTest" | "answersSinceTest"> {
  const learnerAtTest: Partial<Record<PyqSection, LearnerState>> = {};
  const answersSinceTest: Partial<Record<PyqSection, AnswerLogEntry[]>> = {};
  for (const section of SECTIONS) {
    const latest = evidence.find((e) => e.section === section);
    if (!latest) continue;
    const at = new Date(latest.at);
    const before = entries.filter((x) => x.at <= at);
    const seen = new Set(before.map((x) => x.qid));
    learnerAtTest[section] = modelAt(at);
    answersSinceTest[section] = entries.filter((x) => {
      if (x.at <= at || x.section !== section || x.source === "review" || seen.has(x.qid)) return false;
      seen.add(x.qid);
      return true;
    });
  }
  return { learnerAtTest, answersSinceTest };
}

/** The learner model from the log up to a moment, built once per moment in a request. */
type ModelAt = (at: Date) => LearnerState;

/**
 * One request's model builder. The progress history and the practice-since estimate ask for the model at the same few
 * test times again and again; each build replays the log, so each moment is built once.
 */
function modelBuilder(entries: AnswerLogEntry[]): ModelAt {
  const built = new Map<number, LearnerState>();
  return (at) => {
    const key = at.getTime();
    let model = built.get(key);
    if (!model) {
      model = buildLearnerState(entries.filter((x) => x.at <= at), at);
      built.set(key, model);
    }
    return model;
  };
}

/** The marks the plan would have counted the student at on a given day, from what was known by then. */
function estimateAt(entries: AnswerLogEntry[], evidence: SectionEvidence[], weights: Record<string, TopicWeight>, at: Date, modelAt: ModelAt): number {
  const known = entries.filter((x) => x.at <= at);
  const tests = evidence.filter((e) => e.at <= at.toISOString());
  return estimateCurrentMarks({
    learner: modelAt(at),
    weights,
    evidence: tests,
    ...sinceTests(known, tests, modelAt),
    today: dateIST(at),
  });
}

/** Answers in one passage that make it the day's read passage (a passage has four to six questions). */
const PASSAGE_READ_ANSWERS = 3;

/** Whether the student has read a passage today: most of one passage's questions answered, not a glance at one. */
function readPassageToday(entries: AnswerLogEntry[], today: string): boolean {
  const perPassage = new Map<string, number>();
  for (const e of entries) {
    if (e.source !== "practice" || e.imported || dateIST(e.at) !== today || parsePracticeSetKey(e.setKey)?.kind !== "varc_rc") continue;
    perPassage.set(e.setKey, (perPassage.get(e.setKey) ?? 0) + 1);
  }
  return [...perPassage.values()].some((n) => n >= PASSAGE_READ_ANSWERS);
}

/** Today's work, from the log: practice answers per topic (first meetings, live), timed tests taken, re-tries done. */
function doneTodayFrom(entries: AnswerLogEntry[], today: string): DoneToday {
  const seenBefore = new Set<string>();
  const byTopic = new Map<string, { answered: number; correct: number }>();
  const tests = new Set<string>();
  let reviews = 0;
  for (const e of entries) {
    const first = !seenBefore.has(e.qid);
    seenBefore.add(e.qid);
    if (e.imported || dateIST(e.at) !== today) continue;
    if (e.source === "review") {
      reviews += 1;
      continue;
    }
    // A sectional or mock is one sitting, not practice spread over its topics.
    if (e.source === "pyq_section" || e.source === "pyq_mock") {
      tests.add(e.source === "pyq_section" ? `${e.setKey}|${e.section}` : e.setKey);
      continue;
    }
    if (!first || !e.topicKey) continue;
    const t = byTopic.get(e.topicKey) ?? { answered: 0, correct: 0 };
    t.answered += 1;
    if (e.correct) t.correct += 1;
    byTopic.set(e.topicKey, t);
  }
  const topics = [...byTopic].map(([key, t]) => ({ key, name: getLearnerTopic(key)?.name ?? key, ...t })).sort((a, b) => b.answered - a.answered);
  return { topics, tests: tests.size, reviews };
}

/** Practice chapters' band difficulties moved onto the crowd scale, the same as the answers the model learns from. */
function calibratedDifficulties(bySet: PracticeCoverage["difficultyBySet"], cohort: CohortStats): PracticeCoverage["difficultyBySet"] {
  return Object.fromEntries(
    Object.entries(bySet).map(([key, qs]) => [key, Object.fromEntries(Object.entries(qs).map(([q, b]) => [q, calibratedBand(b, cohort.bandOffsets)]))])
  );
}

const WEEK_MS = 7 * 86400000;
const HISTORY_WEEKS = 26;
/** Each point rebuilds the model from the log up to its day, so a long plan is drawn from at most this many. */
const MAX_HISTORY_POINTS = 10;
/** A section whose latest timed result is this old gets a fresh sectional in Up next. */
const STALE_TEST_DAYS = 30;

function progressTrack(params: {
  /** Weekly points for the chart; without them only the start and today are measured (cheap, for the next-step card). */
  withHistory: boolean;
  entries: AnswerLogEntry[];
  evidence: SectionEvidence[];
  weights: Record<string, TopicWeight>;
  startedAt: Date;
  now: Date;
  nowMarks: number;
  targetMarks: number;
  examDate: string;
  modelAt: ModelAt;
}): ProgressTrack {
  const { withHistory, entries, evidence, weights, startedAt, now, nowMarks, targetMarks, examDate, modelAt } = params;
  const today = dateIST(now);
  const first = new Date(Math.max(startedAt.getTime(), now.getTime() - HISTORY_WEEKS * WEEK_MS));
  const step = withHistory ? Math.max(WEEK_MS, Math.ceil((now.getTime() - first.getTime()) / MAX_HISTORY_POINTS / WEEK_MS) * WEEK_MS) : Infinity;
  const history: ProgressTrack["history"] = [];
  // One point per day: a weekly point that falls on today is today's point, measured now.
  for (let t = first.getTime(); t < now.getTime() && dateIST(new Date(t)) !== today; t += step) {
    history.push({ date: dateIST(new Date(t)), marks: Math.round(estimateAt(entries, evidence, weights, new Date(t), modelAt)) });
  }
  history.push({ date: today, marks: Math.round(nowMarks) });

  const start = dateIST(startedAt);
  const startMarks = history[0].marks;
  const mockPhase = new Date(Date.parse(`${examDate}T00:00:00Z`) - MOCK_FROM_DAYS * 86400000).toISOString().slice(0, 10);
  const pathEnd = daysBetween(start, mockPhase) > 0 ? mockPhase : examDate;
  const expectedNow = pathMarksOn(dateIST(now), { start, startMarks, pathEnd }, targetMarks);
  return { start, startMarks, pathEnd, history, expectedNow };
}

/** The newest past paper this student has never answered from: a fair test of where they stand. */
const newestUnseenPaper = (seen: Set<string>) =>
  PYQ_PAPERS.find((p) => PLAN_WEIGHT_YEARS.includes(p.examYear) && !seen.has(p.slug)) ?? PYQ_PAPERS.find((p) => !seen.has(p.slug)) ?? null;

/**
 * The three starting sectionals. Once one is taken, the others come from the same paper while it has that
 * section untaken, so all three read one exam; otherwise the newest paper the student has not seen.
 */
function buildBaseline(results: TimedResults, seen: Set<string>): Baseline {
  const taken = new Set(results.sectionals.map((s) => `${s.paperSlug}|${s.section}`));
  const basePaper = results.sectionals[0]?.paperSlug ?? null;
  const fresh = newestUnseenPaper(seen)?.slug ?? null;
  const sections = SECTIONS.map((section) => {
    const result = results.evidence.find((e) => e.section === section) ?? null;
    const paperSlug = basePaper && !taken.has(`${basePaper}|${section}`) ? basePaper : fresh;
    const meta = paperSlug ? getPyqPaper(paperSlug) : undefined;
    return {
      section,
      result,
      href: result || !paperSlug ? null : mockPageHref({ paperSlug, section }),
      paperLabel: result || !meta ? null : pyqPaperLabel(meta),
    };
  });
  return { sections, complete: sections.every((s) => s.result !== null) };
}

const mockHrefFor = (paperSlug: string) => mockPageHref({ paperSlug, section: null });

/**
 * A sectional to take: for the section whose latest timed result is oldest, once it is STALE_TEST_DAYS old; or, when
 * practice says every topic is strong but the tests still fall short (`testsShort`), for the weakest section, since
 * only a test can settle which is right.
 */
function staleSectionFrom(results: TimedResults, seen: Set<string>, today: string, goal: GoalPlan): { section: PyqSection; href: string } | null {
  const paper = newestUnseenPaper(seen);
  if (!paper) return null;
  const href = (section: PyqSection) => ({ section, href: mockPageHref({ paperSlug: paper.slug, section }) });
  const ages = SECTIONS.flatMap((section) => {
    const latest = results.evidence.find((e) => e.section === section);
    return latest ? [{ section, age: daysBetween(dateIST(new Date(latest.at)), today) }] : [];
  });
  const oldest = ages.filter((a) => a.age >= STALE_TEST_DAYS).sort((a, b) => b.age - a.age)[0];
  if (oldest) return href(oldest.section);
  const testsShort = goal.currentMarks < goal.targetMarks && !goal.topics.some((t) => t.decision === "must");
  if (!testsShort) return null;
  const weakest = [...goal.sections].sort((a, b) => a.current / a.maxMarks - b.current / b.maxMarks)[0];
  return weakest ? href(weakest.section) : null;
}

/** The whole plan; `light` skips the weekly progress history, for the next-step card on other pages. */
export async function getMyPlan(uid: string, now: Date = new Date(), opts: { light?: boolean } = {}): Promise<MyPlanResponse> {
  // Older attempts only refine the plan; failing to copy them must not take the page down. It retries next visit.
  await backfillAttemptsOnce(uid).catch((err) => console.error("[planQueries] attempt backfill failed", err));
  const today = dateIST(now);
  const [rawEntries, plan, weights, results, inventory, seen, exam, cohort, learning, places] = await Promise.all([
    fetchAnswerLog(uid),
    fetchPlan(uid),
    fetchTopicWeights(),
    fetchTimedResults(uid),
    fetchPracticeInventory(),
    fetchSeenPaperSlugs(uid),
    examDate(uid, today),
    fetchCohortStats().catch((err) => {
      console.error("[planQueries] cohort stats unavailable; using typical values", err);
      return null;
    }),
    fetchTopicLearning(uid),
    // Only to know which topics have a worked example; a failure just leaves the example step out.
    fetchPyqQuestionPlaces().catch((err) => {
      console.error("[planQueries] question places unavailable; no worked examples offered", err);
      return [];
    }),
  ]);
  const entries = cohort ? calibrateEntries(rawEntries, cohort.bandOffsets) : rawEntries;
  const modelAt = modelBuilder(entries);
  const learner = modelAt(now);
  const baseline = buildBaseline(results, seen);
  const unseen = newestUnseenPaper(seen);
  const startingMockHref = unseen ? mockHrefFor(unseen.slug) : null;
  const doneToday = doneTodayFrom(entries, today);
  const empty = { upNext: [], progress: null, startingMockHref, doneToday };
  if (!plan) return { settings: null, learner, baseline, goal: null, ...empty };
  const { settings, startedAt } = plan;

  // Until the student picks a strategy (after the sectionals), the goal is shown for the selective one.
  const goal = buildGoalPlan({
    targetPercentile: settings.targetPercentile,
    strategy: settings.strategy ?? "selective",
    pickedTopics: settings.pickedTopics,
    examDate: exam,
    learner,
    weights,
    evidence: results.evidence,
    ...sinceTests(entries, results.evidence, modelAt),
    topicHours: cohort ? learnedHours(cohort) : {},
    learningRate: cohort ? studentPace(entries, learner, cohort, now) : 1,
    today,
  });
  if (!baseline.complete || !settings.strategy) return { settings, learner, baseline, goal, ...empty };

  const difficultyBySet = cohort ? calibratedDifficulties(inventory.difficultyBySet, cohort) : inventory.difficultyBySet;
  const coverage: PracticeCoverage = { ...coverageFrom(entries), ...inventory, difficultyBySet };
  const context = { coverage, pyqYears: PLAN_WEIGHT_YEARS, learner, today };
  const withLinks = { ...goal, topics: goal.topics.map((t) => ({ ...t, href: topicPracticeHref(t, context) })) };
  const upNext = buildUpNext({
    ...context,
    goal,
    mockHref: startingMockHref,
    daysSinceMock: results.latestMock ? daysBetween(dateIST(results.latestMock.at), today) : null,
    reviewsDue: showableDue(entries, now).length,
    staleSection: staleSectionFrom(results, seen, today, goal),
    learning,
    exampleTopics: topicsWithExample(places, PLAN_WEIGHT_YEARS),
    readToday: readPassageToday(entries, today),
  });
  // The path starts once every section has a timed result: before that, "now" is a guess from practice alone, and
  // measuring against it read as "60 behind" for a student whose first tests scored nothing.
  const baselineAt = Math.max(
    ...SECTIONS.map((s) => Math.min(...results.evidence.filter((e) => e.section === s).map((e) => Date.parse(e.at))))
  );
  const progress = progressTrack({
    withHistory: !opts.light,
    entries,
    evidence: results.evidence,
    weights,
    startedAt: new Date(Math.max(startedAt.getTime(), baselineAt)),
    now,
    nowMarks: goal.currentMarks,
    targetMarks: goal.targetMarks,
    examDate: exam,
    modelAt,
  });
  return { settings, learner, baseline, goal: withLinks, upNext, progress, startingMockHref, doneToday };
}
