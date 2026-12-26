// useCameFromPlan — whether the current page was opened from the student's plan (its trail's current item), read safely during render
"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { parseTrailSnapshot, readTrailSnapshot, subscribePlanTrail, trailMatches } from "./planTrail";

const SERVER_TRAIL = () => null;

export function useCameFromPlan(): boolean {
  const pathname = usePathname();
  const state = parseTrailSnapshot(useSyncExternalStore(subscribePlanTrail, readTrailSnapshot, SERVER_TRAIL));
  const current = state?.trail.items[state.trail.index];
  return current !== undefined && trailMatches(current, pathname, state?.search ?? "");
}
