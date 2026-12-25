// planTrail — remembers, for this tab, that the student came from their plan, so the page they land on can say so and offer the next item
import type { UpNextItem } from "@/app/cat-prep/models/learner";

const KEY = "sn_plan_trail";

export type PlanTrail = { items: Pick<UpNextItem, "title" | "href">[]; index: number };

/** Called when a plan item is opened: the list it came from, and which one. */
export function startPlanTrail(items: Pick<UpNextItem, "title" | "href">[], index: number): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ items: items.map(({ title, href }) => ({ title, href })), index }));
  } catch {
    // storage unavailable — the page simply will not show the trail
  }
}

export function readPlanTrail(): PlanTrail | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const trail = JSON.parse(raw) as PlanTrail;
    return Array.isArray(trail.items) && trail.items[trail.index] ? trail : null;
  } catch {
    return null;
  }
}

/** The path part of a plan link, which is what the current page is matched against. */
export const trailPath = (href: string) => href.split("?")[0];
