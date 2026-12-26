// useCameFromPlan — whether the current page was opened from the student's plan (its trail's current item), read safely during render
"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { parsePlanTrail, readPlanTrailRaw, subscribePlanTrail, trailPath } from "./planTrail";

const SERVER_TRAIL = () => null;

export function useCameFromPlan(): boolean {
  const pathname = usePathname();
  const trail = parsePlanTrail(useSyncExternalStore(subscribePlanTrail, readPlanTrailRaw, SERVER_TRAIL));
  const current = trail?.items[trail.index];
  return current !== undefined && trailPath(current.href) === pathname;
}
