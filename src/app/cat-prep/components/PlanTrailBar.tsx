// PlanTrailBar — a slim bar under the header on a page opened from the plan: what this is, how far a drill has got, "Done, start practising" after a topic's lessons, the next item, and the way back
"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { saveMyLearning } from "@/app/cat-prep/lib/meApi";
import { MY_PLAN_PATH } from "@/constants/routes";
import { checkedInSet, parseTrailSnapshot, readTrailSnapshot, startPlanTrail, subscribePlanTrail, trailMatches, type PlanTrail } from "@/app/cat-prep/lib/planTrail";
import { subscribePracticeProgress } from "@/app/cat-prep/lib/practiceProgressStore";

// Nothing is stored on the server, so it renders no bar and the first client render matches it.
const SERVER_TRAIL = () => null;
const SERVER_CHECKED = () => 0;

// A player can save progress while it renders, and React forbids updating another component mid-render, so the bar
// takes the news once that render has finished.
const subscribeAfterRender = (onChange: () => void) => subscribePracticeProgress(() => queueMicrotask(onChange));

/** The trail's current item when this page is it; null elsewhere. */
function currentOf(trail: PlanTrail | null, pathname: string, search: string) {
  if (!trail || pathname === MY_PLAN_PATH) return null;
  const current = trail.items[trail.index];
  return trailMatches(current, pathname, search) ? current : null;
}

export default function PlanTrailBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Both reads go through the store hook: the React Compiler would otherwise keep a stale trail or count.
  const state = parseTrailSnapshot(useSyncExternalStore(subscribePlanTrail, readTrailSnapshot, SERVER_TRAIL));
  const trail = state?.trail ?? null;
  const current = currentOf(trail, pathname, state?.search ?? "");
  const drillSet = current?.drill ? current.drill.setKey : undefined;
  const checked = useSyncExternalStore(subscribeAfterRender, () => (drillSet === undefined ? 0 : checkedInSet(drillSet)), SERVER_CHECKED);
  if (!trail || !current) return null;
  const next = trail.items[trail.index + 1];
  const drill = current.drill;
  const done = drill ? Math.min(drill.questions, Math.max(0, checked - trail.startChecked)) : 0;
  const finished = drill !== undefined && done >= drill.questions;
  const finish = current.finish;

  // The topic's lessons are done: record it, then on to the practice that follows, or back to the plan. If the record
  // can't be saved the student stays here and is told, rather than moving on with the plan still asking them to learn it.
  const finishLearning = async () => {
    if (!finish) return;
    const user = auth.currentUser;
    if (!user) return;
    setSaving(true);
    setSaveFailed(false);
    const saved = await saveMyLearning(user, finish.topicKey, finish.mode).catch(() => false);
    setSaving(false);
    if (!saved) {
      setSaveFailed(true);
      return;
    }
    if (next) {
      startPlanTrail(trail.items, trail.index + 1);
      router.push(next.href);
    } else {
      router.push(MY_PLAN_PATH);
    }
  };

  return (
    <nav className="pl-trail" aria-label="Your plan" data-finished={finished || undefined} data-float={current.lesson || drill !== undefined || undefined}>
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
          {saveFailed && (
            <span className="pl-trail__error" role="alert">
              Couldn&apos;t save. Check your connection and try again.
            </span>
          )}
          {finish ? (
            <button type="button" className="pl-trail__next pl-trail__finish" disabled={saving} onClick={finishLearning}>
              {saving ? "Saving…" : next ? "Done, start practising →" : "Done: back to plan"}
            </button>
          ) : next && (
            <Link href={next.href} className="pl-trail__next" onClick={() => startPlanTrail(trail.items, trail.index + 1)}>
              Next: {next.title} →
            </Link>
          )}
          {!(finish && !next) && (
            <Link href={MY_PLAN_PATH} className="pl-trail__back">
              {finished && !next ? "Done: back to plan" : "Back to plan"}
            </Link>
          )}
        </span>
      </div>
    </nav>
  );
}
