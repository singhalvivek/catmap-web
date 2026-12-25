// learnerModel — pure: turns one student's answer log into what the plan knows about them (topic ability, mistakes, habit)
//
// Ability is a Rasch/Elo estimate per topic and per section: each answer nudges theta towards what the
// answer says, by more while the estimate is young. The same maths as the local adaptive trainer.
import type { AnswerLogEntry, HabitState, LearnerState, MistakeEntry, SectionState, TopicLevel, TopicState } from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { dateIST, daysBetween } from "./dateIST";
import { RELIABLE_P } from "@/constants/plan";

export const SECTIONS: PyqSection[] = ["VARC", "DILR", "QA"];

const K_YOUNG = 0.4;
const K_SETTLED = 0.15;
const SETTLED_AFTER = 20;
const THETA_LIMIT = 4;
const RECENT = 10;
const MISTAKES_KEPT = 50;

/** Below this many answers a topic's level is a guess, so it is shown as "just started". */
export const MIN_ANSWERS_FOR_LEVEL = 5;
export const WEAK_BELOW = 0.45;
/** The same bar the goal engine uses for "reliable", so a topic labelled Strong is never also a Focus topic. */
export const STRONG_FROM = RELIABLE_P;

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Chance of getting a question of difficulty b right at ability theta. */
export const pCorrect = (theta: number, b = 0) => sigmoid(theta - b);

export function levelFor(theta: number, answered: number): TopicLevel {
  if (answered === 0) return "not_started";
  if (answered < MIN_ANSWERS_FOR_LEVEL) return "just_started";
  const p = pCorrect(theta);
  if (p < WEAK_BELOW) return "weak";
  if (p < STRONG_FROM) return "getting_there";
  return "strong";
}

function update(theta: number, answered: number, correct: boolean, b: number): number {
  const k = answered < SETTLED_AFTER ? K_YOUNG : K_SETTLED;
  const next = theta + k * ((correct ? 1 : 0) - pCorrect(theta, b));
  return Math.max(-THETA_LIMIT, Math.min(THETA_LIMIT, next));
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
    const d = dateIST(new Date(now.getTime() - cursor * 86400000));
    if (!days.has(d)) break;
    streak += 1;
    cursor += 1;
  }

  return { activeDays14, streak };
}

/** Entries must be oldest first, as fetchAnswerLog returns them. */
export function buildLearnerState(entries: AnswerLogEntry[], now: Date): LearnerState {
  const topics: Record<string, TopicState> = {};
  const recent = new Map<string, boolean[]>();
  const sections = Object.fromEntries(
    SECTIONS.map((s) => [s, { section: s, theta: 0, answered: 0, correct: 0 }])
  ) as Record<PyqSection, SectionState>;
  const lastByQid = new Map<string, AnswerLogEntry>();

  for (const e of entries) {
    // A question met again (a mock's question re-checked in the paper reader after reading its solution, or a
    // daily-set question drawn from the same papers) says little new, so only its first answer moves ability.
    const firstMeeting = !lastByQid.has(e.qid);
    lastByQid.set(e.qid, e);
    if (!firstMeeting) continue;

    const sec = sections[e.section];
    if (sec) {
      sec.theta = update(sec.theta, sec.answered, e.correct, e.difficulty);
      sec.answered += 1;
      if (e.correct) sec.correct += 1;
    }

    if (e.topicKey) {
      const t = (topics[e.topicKey] ??= {
        key: e.topicKey,
        section: e.section,
        theta: 0,
        answered: 0,
        correct: 0,
        recentCorrect: 0,
        recentAnswered: 0,
        level: "not_started",
        lastAt: null,
      });
      t.theta = update(t.theta, t.answered, e.correct, e.difficulty);
      t.answered += 1;
      if (e.correct) t.correct += 1;
      t.lastAt = e.at.toISOString();
      const r = [...(recent.get(e.topicKey) ?? []), e.correct].slice(-RECENT);
      recent.set(e.topicKey, r);
    }
  }

  for (const t of Object.values(topics)) {
    const r = recent.get(t.key) ?? [];
    t.recentAnswered = r.length;
    t.recentCorrect = r.filter(Boolean).length;
    t.level = levelFor(t.theta, t.answered);
  }

  const mistakes: MistakeEntry[] = [...lastByQid.values()]
    .filter((e) => !e.correct)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MISTAKES_KEPT)
    .map((e) => ({ qid: e.qid, topicKey: e.topicKey, section: e.section, setKey: e.setKey, qNum: e.qNum, at: e.at.toISOString() }));

  return { topics, sections, mistakes, habit: habitFrom(entries, now), totalAnswered: entries.length };
}
