// learnerModel — pure: turns one student's answer log into what the plan knows about them (ability with its uncertainty, speed, mistakes, habit)
//
// Ability is a Bayesian Elo (Rasch) estimate per section and per topic: each answer moves theta by the
// answer's surprise times the current uncertainty, and shrinks that uncertainty by the information the answer
// carried. Uncertainty grows slowly between answers, because students learn and forget. A topic's first answer
// starts from what its section already says, so an untouched topic and a just-touched one agree. Only a
// question's first answer is evidence: a re-try comes after its solution was shown, so it says how well the
// student remembers, not how able they are.
import type {
  AnswerLogEntry,
  HabitState,
  LearnerState,
  MistakeEntry,
  SectionState,
  TopicLevel,
  TopicSpeed,
  TopicState,
} from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { dateIST, daysBetween } from "./dateIST";
import { RELIABLE_P, SCRATCH_P, SECTION_PACE_SECONDS } from "@/constants/plan";
import { FAST_RATIO, OVERTIME_RATIO } from "@/constants/analysis";
import { alsoTopicsForSet } from "./learnerTopicMap";

export const SECTIONS: PyqSection[] = ["VARC", "DILR", "QA"];

/** Prior uncertainty (variance, logits²) of a section before any answer. */
const SECTION_PRIOR_VAR = 1;
/** How far one topic sits from its section for a typical student (sd, logits): a topic's prior spread around it. */
const TOPIC_SPREAD = 0.7;
/** Variance added per day without an answer, capped at the prior: ability moves between sittings. */
const DRIFT_PER_DAY = 0.002;
const THETA_LIMIT = 4;
const RECENT = 10;
const MISTAKES_KEPT = 50;
const DAY_MS = 86400000;
/** A chapter that also drills a related topic (Linear & Quadratic → Linear Equations) moves that topic at this weight. */
const ALSO_WEIGHT = 0.5;
/** Timed answers a topic's speed is read from, and the fewest that say anything. */
const SPEED_WINDOW = 20;
const MIN_TIMED_ANSWERS = 5;
const SLOW_ACCURACY_FROM = 0.7;
const CARELESS_ACCURACY_BELOW = 0.5;

/** z for a one-sided 80% bound: a topic counts as reliable once θ − z·σ reaches the reliable level. */
export const DONE_Z = 0.84;
/** While a topic's σ is above this, its level is still a guess ("Few answers yet"): about five answers. */
export const LEVEL_SIGMA = 0.65;
export const WEAK_BELOW = 0.45;
export const logit = (p: number) => Math.log(p / (1 - p));
export const THETA_RELIABLE = logit(RELIABLE_P);
/** Where a topic counts as started from scratch, for scaling its hours. */
export const THETA_SCRATCH = logit(SCRATCH_P);

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Chance of getting a question of difficulty b right at ability theta. */
export const pCorrect = (theta: number, b = 0) => sigmoid(theta - b);

/** Reliable on the evidence, not just on average: the lower 80% bound has reached the reliable level. */
export const isReliable = (theta: number, sigma: number) => theta - DONE_Z * sigma >= THETA_RELIABLE;

export function levelFor(theta: number, sigma: number, answered: number): TopicLevel {
  if (answered === 0) return "not_started";
  // Reliable on the evidence is strong however few the topic's own answers: the section's tests count too.
  if (isReliable(theta, sigma)) return "strong";
  if (sigma > LEVEL_SIGMA) return "just_started";
  return pCorrect(theta) < WEAK_BELOW ? "weak" : "getting_there";
}

type Estimate = { theta: number; variance: number; lastAt: Date | null };

/** Uncertainty grows with the days since the last answer, never past the prior it started from. */
function age(est: Estimate, at: Date, priorVar: number): void {
  if (!est.lastAt || est.variance >= priorVar) return;
  const days = Math.max(0, (at.getTime() - est.lastAt.getTime()) / DAY_MS);
  est.variance = Math.min(priorVar, est.variance + days * DRIFT_PER_DAY);
}

/** One Laplace step of the logistic model: information shrinks the variance, surprise moves theta. */
function observe(est: Estimate, correct: boolean, b: number, weight: number, at: Date): void {
  const p = pCorrect(est.theta, b);
  est.variance = 1 / (1 / est.variance + weight * p * (1 - p));
  est.theta = Math.max(-THETA_LIMIT, Math.min(THETA_LIMIT, est.theta + est.variance * weight * ((correct ? 1 : 0) - p)));
  est.lastAt = at;
}

function habitFrom(entries: AnswerLogEntry[], now: Date): HabitState {
  // Uploaded answers carry the upload time, which says nothing about when the student studies.
  const live = entries.filter((e) => !e.imported);
  const today = dateIST(now);
  const days = new Set(live.map((e) => dateIST(e.at)));

  const activeDays14 = [...days].filter((d) => {
    const ago = daysBetween(d, today);
    return ago >= 0 && ago < 14;
  }).length;

  // A streak still counts until today ends, so one that reached yesterday is alive.
  let streak = 0;
  let cursor = days.has(today) ? 0 : 1;
  for (;;) {
    const d = dateIST(new Date(now.getTime() - cursor * DAY_MS));
    if (!days.has(d)) break;
    streak += 1;
    cursor += 1;
  }

  return { activeDays14, streak };
}

export const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Slow but accurate, or fast but careless, against the timed paper's pace; null when neither or too few timed answers. */
export function speedFor(times: number[], recent: boolean[], section: PyqSection): { medianTimeSec: number | null; speed: TopicSpeed } {
  const medianTimeSec = median(times);
  const pace = SECTION_PACE_SECONDS[section];
  if (medianTimeSec === null || times.length < MIN_TIMED_ANSWERS || recent.length === 0) return { medianTimeSec, speed: null };
  const accuracy = recent.filter(Boolean).length / recent.length;
  if (accuracy >= SLOW_ACCURACY_FROM && medianTimeSec > OVERTIME_RATIO * pace) return { medianTimeSec, speed: "slow" };
  if (accuracy < CARELESS_ACCURACY_BELOW && medianTimeSec < FAST_RATIO * pace) return { medianTimeSec, speed: "careless" };
  return { medianTimeSec, speed: null };
}

/** Told after each answer that moves a topic, for measuring how fast students' ability grows with practice. */
export type TopicUpdateObserver = (update: { key: string; answered: number; theta: number; timeSec: number | null; own: boolean }) => void;

type TopicWork = {
  key: string;
  section: PyqSection;
  est: Estimate;
  priorVar: number;
  answered: number;
  correct: number;
  lastAt: string | null;
  lastDay: TopicState["lastDay"];
  times: number[];
  recent: boolean[];
};

/** Entries must be oldest first, as fetchAnswerLog returns them. */
export function buildLearnerState(entries: AnswerLogEntry[], now: Date, onTopicUpdate?: TopicUpdateObserver): LearnerState {
  const topics = new Map<string, TopicWork>();
  const sectionEst = Object.fromEntries(
    SECTIONS.map((s) => [s, { theta: 0, variance: SECTION_PRIOR_VAR, lastAt: null }])
  ) as Record<PyqSection, Estimate>;
  const sectionCounts = Object.fromEntries(SECTIONS.map((s) => [s, { answered: 0, correct: 0 }])) as Record<PyqSection, { answered: number; correct: number }>;
  const lastByQid = new Map<string, AnswerLogEntry>();
  const firstByQid = new Map<string, AnswerLogEntry>();

  const topicFor = (key: string, section: PyqSection, at: Date): TopicWork => {
    let t = topics.get(key);
    if (!t) {
      // Starts where its section stands now, so the first answer moves it from there instead of resetting it.
      const sec = sectionEst[section];
      age(sec, at, SECTION_PRIOR_VAR);
      const priorVar = TOPIC_SPREAD * TOPIC_SPREAD + sec.variance;
      t = { key, section, est: { theta: sec.theta, variance: priorVar, lastAt: null }, priorVar, answered: 0, correct: 0, lastAt: null, lastDay: null, times: [], recent: [] };
      topics.set(key, t);
    }
    return t;
  };

  /**
   * Every answer counts towards a topic's tally; only its own questions (`own`, not a shared chapter's) count in the
   * last-ten record, its speed and its practice days.
   */
  const countAnswer = (t: TopicWork, e: AnswerLogEntry, own: boolean) => {
    t.lastAt = e.at.toISOString();
    t.answered += 1;
    if (e.correct) t.correct += 1;
    if (own) {
      t.recent = [...t.recent, e.correct].slice(-RECENT);
      if (e.timeSec !== null && e.timeSec > 0 && !e.imported) t.times = [...t.times, e.timeSec].slice(-SPEED_WINDOW);
    }
    // A practice sitting, not a timed test: a hard sectional is not a "tough set" to bring back.
    if (own && e.source === "practice") {
      const day = dateIST(e.at);
      const sameDay = t.lastDay?.date === day ? t.lastDay : null;
      t.lastDay = { date: day, answered: (sameDay?.answered ?? 0) + 1, correct: (sameDay?.correct ?? 0) + (e.correct ? 1 : 0) };
    }
    onTopicUpdate?.({ key: t.key, answered: t.answered, theta: t.est.theta, timeSec: e.imported ? null : e.timeSec, own });
  };

  for (const e of entries) {
    const previous = lastByQid.get(e.qid);
    lastByQid.set(e.qid, e);
    if (!firstByQid.has(e.qid)) firstByQid.set(e.qid, e);
    // A question met again (a mock question re-checked after its solution, a daily-set question drawn from the same
    // papers, a spaced re-try) says little new about ability, so only its first answer moves it.
    if (previous) continue;
    const b = e.difficulty;

    // Topics first: a topic met for the first time takes its prior from the section as it stood before this answer,
    // so the answer is not counted twice (once through the section, again on the topic).
    const own = e.topicKey ? topicFor(e.topicKey, e.section, e.at) : null;
    const shared = e.source === "practice" ? alsoTopicsForSet(e.setKey).map((key) => topicFor(key, e.section, e.at)) : [];

    const sec = sectionEst[e.section];
    if (sec) {
      age(sec, e.at, SECTION_PRIOR_VAR);
      observe(sec, e.correct, b, 1, e.at);
      sectionCounts[e.section].answered += 1;
      if (e.correct) sectionCounts[e.section].correct += 1;
    }

    if (own) {
      age(own.est, e.at, own.priorVar);
      observe(own.est, e.correct, b, 1, e.at);
      countAnswer(own, e, true);
    }
    for (const t of shared) {
      age(t.est, e.at, t.priorVar);
      observe(t.est, e.correct, b, ALSO_WEIGHT, e.at);
      countAnswer(t, e, false);
    }
  }

  const out: Record<string, TopicState> = {};
  for (const t of topics.values()) {
    age(t.est, now, t.priorVar);
    const sigma = Math.sqrt(t.est.variance);
    const speed = speedFor(t.times, t.recent, t.section);
    out[t.key] = {
      key: t.key,
      section: t.section,
      theta: t.est.theta,
      sigma,
      answered: t.answered,
      correct: t.correct,
      recentAnswered: t.recent.length,
      recentCorrect: t.recent.filter(Boolean).length,
      level: levelFor(t.est.theta, sigma, t.answered),
      lastAt: t.lastAt,
      lastDay: t.lastDay,
      medianTimeSec: speed.medianTimeSec,
      speed: speed.speed,
    };
  }

  const sections = Object.fromEntries(
    SECTIONS.map((s) => {
      age(sectionEst[s], now, SECTION_PRIOR_VAR);
      const state: SectionState = { section: s, theta: sectionEst[s].theta, sigma: Math.sqrt(sectionEst[s].variance), ...sectionCounts[s] };
      return [s, state];
    })
  ) as Record<PyqSection, SectionState>;

  // A mistake is a question whose latest attempt is wrong: one put right in a review no longer is.
  const mistakes: MistakeEntry[] = [...lastByQid.values()]
    .filter((e) => !e.correct)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MISTAKES_KEPT)
    .map((e) => {
      const first = firstByQid.get(e.qid) ?? e;
      return { qid: e.qid, topicKey: e.topicKey, section: e.section, setKey: first.setKey, qNum: first.qNum, at: e.at.toISOString() };
    });

  return {
    topics: out,
    sections,
    mistakes,
    habit: habitFrom(entries, now),
    totalAnswered: entries.filter((e) => e.source !== "review").length,
  };
}

/** A topic's ability for planning: its own estimate, or what its section implies for one never answered. */
export function topicAbility(learner: LearnerState, key: string, section: PyqSection): { theta: number; sigma: number } {
  const t = learner.topics[key];
  if (t && t.answered > 0) return { theta: t.theta, sigma: t.sigma };
  const s = learner.sections[section];
  return { theta: s?.theta ?? 0, sigma: Math.sqrt(TOPIC_SPREAD * TOPIC_SPREAD + (s?.sigma ?? Math.sqrt(SECTION_PRIOR_VAR)) ** 2) };
}
