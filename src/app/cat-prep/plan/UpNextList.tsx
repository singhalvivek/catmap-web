// UpNextList — what to do next, in order, for however long the student has: each button opens the exact question to start on
"use client";

import Link from "next/link";
import type { UpNextItem } from "@/app/cat-prep/models/learner";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import { startPlanTrail } from "@/app/cat-prep/lib/planTrail";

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
          <Link
            href={item.href}
            className="ed-btn pl-today__go"
            data-weight={index === 0 ? "primary" : "secondary"}
            onClick={() => {
              startPlanTrail(items, index);
              trackEvent(ANALYTICS_EVENT.planItemStarted, { kind: item.kind, topic: item.topicKey ?? "", position: index + 1 });
            }}
          >
            {item.kind === "continue" ? "Continue" : index === 0 ? "Start" : "Open"}
          </Link>
        </li>
      ))}
    </ol>
  );
}
