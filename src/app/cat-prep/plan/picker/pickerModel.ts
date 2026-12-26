// pickerModel — pure: the chapter picker's state turned into what the meter says, and the payload that saves it
import type { GoalCoverage, PlanSettings, TopicPlan } from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { countCoverage, countedTopics, type CoverageCount, coversGoal, shortSection } from "@/lib/coverage";
import type { PlanSettingsPatch } from "@/lib/planSettingsInput";

/** At most this many chapters are offered to close a gap in one tap. */
export const TOP_UP_MAX = 3;

export const isDaily = (key: string) => getLearnerTopic(key)?.daily === true;
export const prerequisitesOf = (key: string) => getLearnerTopic(key)?.prerequisites ?? [];

/** Topics that always count and cannot be unticked: already strong, or read daily. */
export function alwaysIn(topics: TopicPlan[]): string[] {
  return topics.filter((t) => t.decision === "done" || isDaily(t.key)).map((t) => t.key);
}

/** What the picker opens with: the student's own chapters, or the approach they are on, or the suggestion. */
export function initialTicks(topics: TopicPlan[], coverage: GoalCoverage, settings: PlanSettings): Set<string> {
  const always = new Set(alwaysIn(topics));
  const tickable = (k: string) => !always.has(k);
  if (settings.strategy === "custom" && settings.pickedTopics) return new Set(settings.pickedTopics.filter(tickable));
  if (settings.strategy === "everything") return new Set(topics.filter((t) => t.perPaper > 0 && tickable(t.key)).map((t) => t.key));
  // The plan's actual Focus list, widened past the suggested chapters to keep a steady pace.
  return new Set(topics.filter((t) => t.decision === "must" && tickable(t.key)).map((t) => t.key));
}

export function countFor(topics: TopicPlan[], ticked: Set<string>): { counted: Set<string>; count: CoverageCount } {
  const strong = new Set(topics.filter((t) => t.decision === "done").map((t) => t.key));
  const counted = countedTopics(ticked, prerequisitesOf, alwaysIn(topics), (k) => strong.has(k));
  return { counted, count: countCoverage(topics, counted) };
}

/** Unticked chapters worth adding, best value first (the engine's own order: marks gained per hour). */
export function bestToAdd(topics: TopicPlan[], counted: Set<string>, section?: PyqSection): TopicPlan[] {
  return topics
    .filter((t) => !counted.has(t.key) && t.perPaper > 0 && t.gain > 0 && (!section || t.section === section))
    .sort((a, b) => b.gain / Math.max(1, b.hours) - a.gain / Math.max(1, a.hours));
}

/** The fewest chapters (up to TOP_UP_MAX) that make the selection enough: the short section first, then overall. */
export function topUp(topics: TopicPlan[], ticked: Set<string>, coverage: GoalCoverage): TopicPlan[] {
  const added: TopicPlan[] = [];
  const next = new Set(ticked);
  while (added.length < TOP_UP_MAX) {
    const { counted, count } = countFor(topics, next);
    if (coversGoal(count, coverage.need, coverage.basis.available)) break;
    const candidate = bestToAdd(topics, counted, shortSection(count, coverage.need) ?? undefined)[0];
    if (!candidate) break;
    added.push(candidate);
    next.add(candidate.key);
  }
  return added;
}

const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((k) => b.has(k));

/**
 * The save request. A selection equal to an approach is saved as that approach, so a student who opens the picker and
 * saves unchanged keeps a plan that adapts; anything else is their own chapters.
 */
export function savePatch(topics: TopicPlan[], ticked: Set<string>, coverage: GoalCoverage): PlanSettingsPatch {
  const always = new Set(alwaysIn(topics));
  const listed = new Set(topics.map((t) => t.key));
  const { counted } = countFor(topics, ticked);
  const chosen = new Set([...counted].filter((k) => listed.has(k) && !always.has(k)));
  const suggested = new Set(coverage.suggested.filter((k) => !always.has(k)));
  const everything = new Set(topics.filter((t) => t.perPaper > 0 && !always.has(t.key)).map((t) => t.key));
  // "Everything" first: under that approach the Focus list is every chapter, so it would also match the Focus list.
  if (sameSet(chosen, everything)) return { strategy: "everything" };
  const focus = new Set(topics.filter((t) => t.decision === "must" && !always.has(t.key)).map((t) => t.key));
  if (sameSet(chosen, suggested) || sameSet(chosen, focus)) return { strategy: "selective" };
  return { pickedTopics: [...ticked] };
}
