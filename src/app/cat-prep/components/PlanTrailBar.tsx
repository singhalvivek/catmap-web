// PlanTrailBar — a slim bar under the header on a page opened from the plan: what this is, how far a drill has got, "Done, start practising" after a topic's lessons, the next item, and the way back
"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { saveMyLearning } from "@/app/cat-prep/lib/meApi";
import { MY_PLAN_PATH } from "@/constants/routes";
import { checkedInSet, parsePlanTrail, readPlanTrailRaw, startPlanTrail, subscribePlanTrail, trailPath, type PlanTrail } from "@/app/cat-prep/lib/planTrail";
import { subscribePracticeProgress } from "@/app/cat-prep/lib/practiceProgressStore";

// Nothing is stored on the server, so it renders no bar and the first client render matches it.
const SERVER_TRAIL = () => null;
const SERVER_CHECKED = () => 0;

// A player can save progress while it renders, and React forbids updating another component mid-render, so the bar
// takes the news once that render has finished.
const subscribeAfterRender = (onChange: () => void) => subscribePracticeProgress(() => queueMicrotask(onChange));

/** The trail when this page is its current item; null elsewhere. */
function currentOf(trail: PlanTrail | null, pathname: string) {
  if (!trail || pathname === MY_PLAN_PATH) return null;
  const current = trail.items[trail.index];
  return trailPath(current.href) === pathname ? current : null;
}

export default function PlanTrailBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  // Both reads go through the store hook: the React Compiler would otherwise keep a stale trail or count.
  const trail = parsePlanTrail(useSyncExternalStore(subscribePlanTrail, readPlanTrailRaw, SERVER_TRAIL));
  const current = currentOf(trail, pathname);
  const setKey = current?.drill?.setKey ?? null;
  const checked = useSyncExternalStore(subscribeAfterRender, () => (setKey ? checkedInSet(setKey) : 0), SERVER_CHECKED);
  if (!trail || !current) return null;
  const next = trail.items[trail.index + 1];
  const drill = current.drill;
  const done = drill ? Math.min(drill.questions, Math.max(0, checked - trail.startChecked)) : 0;
  const finished = drill !== undefined && done >= drill.questions;
  const finish = current.finish;

  // The topic's lessons are done: record it (signed in), then on to the practice that follows, or back to the plan.
  const finishLearning = async () => {
    if (!finish) return;
    setSaving(true);
    const user = auth.currentUser;
    if (user) await saveMyLearning(user, finish.topicKey, finish.mode).catch(() => false);
    if (next) {
      startPlanTrail(trail.items, trail.index + 1);
      router.push(next.href);
    } else {
      router.push(MY_PLAN_PATH);
    }
    // The bar lives in the header, which stays mounted across pages: clear the state for the next one.
    setSaving(false);
  };

  return (
    <nav className="pl-trail" aria-label="Your plan" data-finished={finished || undefined} data-float={current.step || undefined}>
      <div className="ed-shell pl-trail__inner">
        <span className="pl-trail__what">
          <span className="pl-trail__label">From your plan</span> {current.title}
          {drill && (
            <span className="pl-trail__count" aria-live="polite">
              {" "}· {finished ? "Done" : `${done} of ${drill.questions} done`}
            </span>
          )}
        </span>
        <span className="pl-trail__links">
          {finish ? (
            <button type="button" className="pl-trail__next pl-trail__finish" disabled={saving} onClick={finishLearning}>
              {saving ? "Saving…" : next ? "Done, start practising →" : "Done: back to plan"}
            </button>
          ) : next && (
            <Link href={next.href} className="pl-trail__next" onClick={() => startPlanTrail(trail.items, trail.index + 1)}>
              Next: {next.title} →
            </Link>
          )}
          <Link href={MY_PLAN_PATH} className="pl-trail__back">
            {finished && !next ? "Done: back to plan" : "Back to plan"}
          </Link>
        </span>
      </div>
    </nav>
  );
}
