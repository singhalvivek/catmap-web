// PlanTrailBar — a slim bar under the header on a page opened from the plan: what this is, the next item, and the way back
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MY_PLAN_PATH } from "@/constants/routes";
import { readPlanTrail, startPlanTrail, trailPath } from "@/app/cat-prep/lib/planTrail";
import { useIsHydrated } from "@/app/cat-prep/lib/useIsHydrated";

export default function PlanTrailBar() {
  const pathname = usePathname();
  // sessionStorage is read only once hydrated, so the first render matches the server's HTML. It is a few bytes, so
  // every render reads it afresh and a new page picks up the trail its link just wrote.
  const isHydrated = useIsHydrated();
  const trail = isHydrated ? readPlanTrail() : null;

  if (!trail || pathname === MY_PLAN_PATH) return null;
  const current = trail.items[trail.index];
  if (trailPath(current.href) !== pathname) return null;
  const next = trail.items[trail.index + 1];

  return (
    <nav className="pl-trail" aria-label="Your plan">
      <div className="ed-shell pl-trail__inner">
        <span className="pl-trail__what">
          <span className="pl-trail__label">From your plan</span> {current.title}
        </span>
        <span className="pl-trail__links">
          {next && (
            <Link href={next.href} className="pl-trail__next" onClick={() => startPlanTrail(trail.items, trail.index + 1)}>
              Next: {next.title} →
            </Link>
          )}
          <Link href={MY_PLAN_PATH} className="pl-trail__back">Back to plan</Link>
        </span>
      </div>
    </nav>
  );
}
