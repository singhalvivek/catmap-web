// planTrail — remembers, for this tab, that the student came from their plan, so the page they land on can say so, count a drill to its end and offer the next item
import type { UpNextItem } from "@/app/cat-prep/models/learner";
import { PLAN_EXAMPLE_PATH } from "@/constants/routes";
import { SECTION_PARAM } from "@/lib/mockScope";
import { allLocalProgress, loadLocalProgress, type PracticeProgress } from "./practiceProgressStore";
import { NO_ANSWER_SENTINEL } from "@/lib/answerMatch";

const KEY = "sn_plan_trail";
/** Fired in this tab whenever a trail starts, so a mounted trail bar picks up the new item. */
const TRAIL_EVENT = "sn:plan-trail";

/**
 * `finish`: the last page of a topic's learn steps, where the bar offers "Done, start practising" and records it.
 * `lesson`: a syllabus lesson page, whose lessons open in a drawer over the page (the bar floats above it) and whose URL
 * moves to the topic page when the drawer closes or to a sibling subtopic.
 */
export type TrailItem = Pick<UpNextItem, "title" | "href" | "drill"> & {
  finish?: { topicKey: string; mode: NonNullable<UpNextItem["learn"]>["mode"] };
  lesson?: boolean;
};

/**
 * The trail a learn or revise item starts: its steps (the last one finishing them), the practice that follows, then
 * whatever came after it in Up next.
 */
export function learnTrail(item: UpNextItem, rest: UpNextItem[]): TrailItem[] {
  if (!item.learn) return [item, ...rest];
  const { topicKey, mode, steps, then } = item.learn;
  const last = steps.length - 1;
  return [
    ...steps.map((step, i) => ({
      title: step.title,
      href: step.href,
      ...(step.href.startsWith(PLAN_EXAMPLE_PATH) ? {} : { lesson: true }),
      ...(i === last ? { finish: { topicKey, mode } } : {}),
    })),
    ...(then ? [then] : []),
    ...rest,
  ];
}

export type PlanTrail = {
  items: TrailItem[];
  index: number;
  /** Questions already checked in the current drill's set when it was opened: the count starts from here. */
  startChecked: number;
};

/** Checked questions that had an answer to check against: a question with no key is checked but answers nothing. */
const realChecks = (progress: PracticeProgress | null) => Object.values(progress?.correctAnswers ?? {}).filter((key) => key && key !== NO_ANSWER_SENTINEL).length;

/**
 * Questions checked so far on this device: in one practice set, or (null) across every set, which is how a past-paper
 * drill is counted, since its questions span many papers.
 */
export const checkedInSet = (setKey: string | null) =>
  setKey === null ? allLocalProgress().reduce((sum, { progress }) => sum + realChecks(progress), 0) : realChecks(loadLocalProgress(setKey));

/** Called when a plan item is opened: the list it came from, and which one. */
export function startPlanTrail(items: TrailItem[], index: number): void {
  try {
    const trail: PlanTrail = {
      items: items.map(({ title, href, drill, finish, lesson }) => ({ title, href, ...(drill ? { drill } : {}), ...(finish ? { finish } : {}), ...(lesson ? { lesson } : {}) })),
      index,
      startChecked: items[index]?.drill ? checkedInSet(items[index].drill.setKey) : 0,
    };
    sessionStorage.setItem(KEY, JSON.stringify(trail));
    window.dispatchEvent(new Event(TRAIL_EVENT));
  } catch {
    // storage unavailable — the page simply will not show the trail
  }
}

/** The stored trail as its raw string: a stable snapshot for useSyncExternalStore. */
export function readPlanTrailRaw(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function subscribePlanTrail(onChange: () => void): () => void {
  window.addEventListener(TRAIL_EVENT, onChange);
  return () => window.removeEventListener(TRAIL_EVENT, onChange);
}

export function parsePlanTrail(raw: string | null): PlanTrail | null {
  if (!raw) return null;
  try {
    const trail = JSON.parse(raw) as PlanTrail;
    return Array.isArray(trail.items) && trail.items[trail.index] ? { ...trail, startChecked: trail.startChecked ?? 0 } : null;
  } catch {
    return null;
  }
}

/** The path part of a plan link. */
export const trailPath = (href: string) => href.split("?")[0];

const sectionOf = (query: string) => new URLSearchParams(query).get(SECTION_PARAM);

/**
 * Whether the page at `pathname` + `search` is this trail item. A lesson page also matches its topic page and sibling
 * subtopics (closing the drawer moves the URL there). Elsewhere the path must match, and so must the section: a
 * sectional and the paper's full mock share a path.
 */
export function trailMatches(item: TrailItem, pathname: string, search: string): boolean {
  const path = trailPath(item.href);
  if (item.lesson) {
    const topic = path.slice(0, path.lastIndexOf("/"));
    return pathname === path || pathname === topic || pathname.startsWith(`${topic}/`);
  }
  return pathname === path && sectionOf(item.href.split("?")[1] ?? "") === sectionOf(search);
}

/**
 * The stored trail and the page's query string as one snapshot for useSyncExternalStore: both decide which item the
 * page is, and a store snapshot is the one value the React Compiler always re-reads.
 */
export function readTrailSnapshot(): string | null {
  const raw = readPlanTrailRaw();
  return raw === null ? null : JSON.stringify([window.location.search, raw]);
}

export function parseTrailSnapshot(snapshot: string | null): { trail: PlanTrail; search: string } | null {
  if (snapshot === null) return null;
  const [search, raw] = JSON.parse(snapshot) as [string, string];
  const trail = parsePlanTrail(raw);
  return trail ? { trail, search } : null;
}
