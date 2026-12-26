// planTrail — remembers, for this tab, that the student came from their plan, so the page they land on can say so, count a drill to its end and offer the next item
import type { UpNextItem } from "@/app/cat-prep/models/learner";
import { loadLocalProgress } from "./practiceProgressStore";

const KEY = "sn_plan_trail";
/** Fired in this tab whenever a trail starts, so a mounted trail bar picks up the new item. */
const TRAIL_EVENT = "sn:plan-trail";

/** `finish`: the last page of a topic's learn steps, where the bar offers "Done, start practising" and records it. */
/** `step`: a page of a topic's learn steps, where the lesson opens in a drawer over the page, so the bar floats above it. */
export type TrailItem = Pick<UpNextItem, "title" | "href" | "drill"> & {
  finish?: { topicKey: string; mode: NonNullable<UpNextItem["learn"]>["mode"] };
  step?: boolean;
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
    ...steps.map((step, i) => ({ title: step.title, href: step.href, step: true, ...(i === last ? { finish: { topicKey, mode } } : {}) })),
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

/** Questions checked so far in a practice set on this device (the players save every Check here). */
export const checkedInSet = (setKey: string) => Object.keys(loadLocalProgress(setKey)?.correctAnswers ?? {}).length;

/** Called when a plan item is opened: the list it came from, and which one. */
export function startPlanTrail(items: TrailItem[], index: number): void {
  try {
    const trail: PlanTrail = {
      items: items.map(({ title, href, drill, finish, step }) => ({ title, href, ...(drill ? { drill } : {}), ...(finish ? { finish } : {}), ...(step ? { step } : {}) })),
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

/** The path part of a plan link, which is what the current page is matched against. */
export const trailPath = (href: string) => href.split("?")[0];
