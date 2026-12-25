// planQueries — server-side reads and writes behind the personal plan: settings, topic weights from real papers, the starting sectionals, the student's mocks and coverage
import { unstable_cache } from "next/cache";
import { getDb } from "./mongodb";
import { backfillAttemptsOnce, fetchAnswerLog, fetchSeenPaperSlugs } from "./answerLog";
import { buildLearnerState } from "./learnerModel";
import { buildGoalPlan, estimateCurrentMarks, type TopicWeight } from "./goalEngine";
import { buildUpNext, topicPracticeHref, type PracticeCoverage } from "./upNext";
import { practiceChapterStorageKey, pyqQuestionTopic } from "./learnerTopicMap";
import { fetchDilrSetNumbersByChapter } from "./practiceQueries";
import { adoptLegacyTarget, getProfileDoc, saveTargetPercentile } from "./userProfileQueries";
import type { VerifiedUser } from "./verifyIdToken";
import { dateIST, daysBetween } from "./dateIST";
import { cleanPickedTopics, examDateFor, type PlanSettingsPatch } from "./planSettingsInput";
import { mockPageHref } from "./mockScope";
import { pathMarksOn } from "./progressPath";
import { PYQ_PAPERS, getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { PYQ_TOPIC_YEARS } from "@/constants/pyqTopics";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { MOCK_FROM_DAYS, WEIGHT_YEARS_COUNT } from "@/constants/plan";
import {
  PRACTICE_QUESTIONS_COLLECTION,
  PRACTICE_RCS_COLLECTION,
  PYQ_ATTEMPTS_COLLECTION,
  PYQ_QUESTIONS_COLLECTION,
  PYQ_SECTION_ATTEMPTS_COLLECTION,
} from "@/constants/collections";
import { PLAN_STRATEGIES } from "@/app/cat-prep/models/learner";
import type {
  AnswerLogEntry,
  Baseline,
  MyPlanResponse,
  PlanSettings,
  SectionEvidence,
  LearnerState,
  ProgressTrack,
} from "@/app/cat-prep/models/learner";
import { SECTIONS } from "./learnerModel";
import type { PyqQuestionType, PyqSection } from "@/app/cat-prep/models/pyq";

const PLANS_COLLECTION = "study_plans";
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
  const collection = db.collection<PlanDoc>(PLANS_COLLECTION);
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

export const PLAN_WEIGHT_YEARS = PYQ_TOPIC_YEARS.slice(0, WEIGHT_YEARS_COUNT);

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
const NO_KEY = { $in: [null, ""] };

const fetchPracticeInventory = unstable_cache(
  async (): Promise<Pick<PracticeCoverage, "rcNumbers" | "dilrSetsByChapter" | "keylessBySet">> => {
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
    return { rcNumbers, dilrSetsByChapter, keylessBySet };
  },
  ["plan-practice-inventory"],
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

function coverageFrom(entries: AnswerLogEntry[]): Pick<PracticeCoverage, "answeredBySet" | "lastSetKey"> {
  const answeredBySet: Record<string, number[]> = {};
  let lastSetKey: string | null = null;
  for (const e of entries) {
    if (e.source !== "practice" || e.qNum === null) continue;
    (answeredBySet[e.setKey] ??= []).push(e.qNum);
    if (!e.imported) lastSetKey = e.setKey;
  }
  return { answeredBySet, lastSetKey };
}

// ---- Progress, measured as it would have been on each past day ----

/** Each tested section's learner model just after its latest test (up to `at`), for measuring practice since. */
function learnerAfterTests(entries: AnswerLogEntry[], evidence: SectionEvidence[]): Partial<Record<PyqSection, LearnerState>> {
  const out: Partial<Record<PyqSection, LearnerState>> = {};
  for (const section of SECTIONS) {
    const latest = evidence.find((e) => e.section === section);
    if (!latest) continue;
    const at = new Date(latest.at);
    out[section] = buildLearnerState(entries.filter((x) => x.at <= at), at);
  }
  return out;
}

/** The marks the plan would have counted the student at on a given day, from what was known by then. */
function estimateAt(entries: AnswerLogEntry[], evidence: SectionEvidence[], weights: Record<string, TopicWeight>, at: Date): number {
  const known = entries.filter((x) => x.at <= at);
  const tests = evidence.filter((e) => e.at <= at.toISOString());
  return estimateCurrentMarks({
    learner: buildLearnerState(known, at),
    weights,
    evidence: tests,
    learnerAtTest: learnerAfterTests(known, tests),
    today: dateIST(at),
  });
}

const WEEK_MS = 7 * 86400000;
const HISTORY_WEEKS = 26;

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
}): ProgressTrack {
  const { withHistory, entries, evidence, weights, startedAt, now, nowMarks, targetMarks, examDate } = params;
  const today = dateIST(now);
  const first = new Date(Math.max(startedAt.getTime(), now.getTime() - HISTORY_WEEKS * WEEK_MS));
  const step = withHistory ? WEEK_MS : Infinity;
  const history: ProgressTrack["history"] = [];
  // One point per day: a weekly point that falls on today is today's point, measured now.
  for (let t = first.getTime(); t < now.getTime() && dateIST(new Date(t)) !== today; t += step) {
    history.push({ date: dateIST(new Date(t)), marks: Math.round(estimateAt(entries, evidence, weights, new Date(t))) });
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

/** The whole plan; `light` skips the weekly progress history, for the next-step card on other pages. */
export async function getMyPlan(uid: string, now: Date = new Date(), opts: { light?: boolean } = {}): Promise<MyPlanResponse> {
  // Older attempts only refine the plan; failing to copy them must not take the page down. It retries next visit.
  await backfillAttemptsOnce(uid).catch((err) => console.error("[planQueries] attempt backfill failed", err));
  const today = dateIST(now);
  const [entries, plan, weights, results, inventory, seen, exam] = await Promise.all([
    fetchAnswerLog(uid),
    fetchPlan(uid),
    fetchTopicWeights(),
    fetchTimedResults(uid),
    fetchPracticeInventory(),
    fetchSeenPaperSlugs(uid),
    examDate(uid, today),
  ]);
  const learner = buildLearnerState(entries, now);
  const baseline = buildBaseline(results, seen);
  const unseen = newestUnseenPaper(seen);
  const startingMockHref = unseen ? mockHrefFor(unseen.slug) : null;
  const empty = { upNext: [], progress: null, startingMockHref };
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
    learnerAtTest: learnerAfterTests(entries, results.evidence),
    today,
  });
  if (!baseline.complete || !settings.strategy) return { settings, learner, baseline, goal, ...empty };

  const coverage: PracticeCoverage = { ...coverageFrom(entries), ...inventory };
  const withLinks = { ...goal, topics: goal.topics.map((t) => ({ ...t, href: topicPracticeHref(t, { coverage, pyqYears: PLAN_WEIGHT_YEARS }) })) };
  const upNext = buildUpNext({
    goal,
    learner,
    coverage,
    today,
    pyqYears: PLAN_WEIGHT_YEARS,
    mockHref: startingMockHref,
    daysSinceMock: results.latestMock ? daysBetween(dateIST(results.latestMock.at), today) : null,
  });
  const progress = progressTrack({
    withHistory: !opts.light,
    entries,
    evidence: results.evidence,
    weights,
    startedAt,
    now,
    nowMarks: goal.currentMarks,
    targetMarks: goal.targetMarks,
    examDate: exam,
  });
  return { settings, learner, baseline, goal: withLinks, upNext, progress, startingMockHref };
}
