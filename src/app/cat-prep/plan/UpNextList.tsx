// UpNextList — what to do next, in order, for however long the student has: each button opens the exact question to start on, or a topic's lessons first
"use client";

import { useState } from "react";
import Link from "next/link";
import type { UpNextItem } from "@/app/cat-prep/models/learner";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import { learnTrail, startPlanTrail } from "@/app/cat-prep/lib/planTrail";
import { PLAN_CHANGED_EVENT } from "@/app/cat-prep/lib/planIntent";
import { saveMyLearning } from "@/app/cat-prep/lib/meApi";
import { auth } from "@/lib/firebase";

function KnowItButton({ topicKey }: { topicKey: string }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const onClick = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setSaving(true);
    setFailed(false);
    try {
      // The plan reloads with the topic's practice in place of this item.
      if (await saveMyLearning(user, topicKey, "known")) window.dispatchEvent(new Event(PLAN_CHANGED_EVENT));
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <button type="button" className="ed-btn pl-today__go" data-weight="secondary" disabled={saving} onClick={onClick}>
      {saving ? "Saving…" : failed ? "Couldn't save: try again" : "I know this"}
    </button>
  );
}

function goLabel(item: UpNextItem, index: number): string {
  if (item.kind === "learn") return "Learn it";
  if (item.kind === "revise") return "Revise";
  if (item.kind === "continue") return "Continue";
  return index === 0 ? "Start" : "Open";
}

export default function UpNextList({ items }: { items: UpNextItem[] }) {
  if (items.length === 0) {
    return <p className="pf-note">Every topic on your list is strong or used up. Take a full mock to refresh the plan.</p>;
  }
  return (
    <ol className="pl-today">
      {items.map((item, index) => (
        <li key={`${item.kind}-${item.href}`} className="pl-today__item">
          <div className="pl-today__body">
            <p className="pl-today__title">{item.title}</p>
            <p className="pl-today__why">{item.why}</p>
          </div>
          <div className="pl-today__actions">
            <Link
              href={item.href}
              className="ed-btn pl-today__go"
              data-weight={index === 0 || item.learn ? "primary" : "secondary"}
              onClick={() => {
                const rest = items.slice(index + 1);
                if (item.learn) startPlanTrail(learnTrail(item, rest), 0);
                else startPlanTrail(items, index);
                trackEvent(ANALYTICS_EVENT.planItemStarted, { kind: item.kind, topic: item.topicKey ?? "", position: index + 1 });
              }}
            >
              {goLabel(item, index)}
            </Link>
            {item.kind === "learn" && item.learn && <KnowItButton topicKey={item.learn.topicKey} />}
          </div>
        </li>
      ))}
    </ol>
  );
}
