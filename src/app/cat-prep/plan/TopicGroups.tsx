// TopicGroups — the Focus topics, each with a button to practise it; If time, Later and Strong folded away underneath
"use client";

import Link from "next/link";
import type { TopicDecision, TopicPlan } from "@/app/cat-prep/models/learner";
import { DECISION_LABEL, LEVEL_LABEL, SPEED_LABEL } from "@/constants/plan";
import { startPlanTrail } from "@/app/cat-prep/lib/planTrail";

/** Focus topics listed open; the rest fold away, so "Prepare everything" is not a wall of 30. */
const FOCUS_SHOWN = 8;

const FOLDED: { decision: TopicDecision; hint: string; ownHint: string }[] = [
  { decision: "bonus", hint: "worth adding once your Focus topics are going well", ownHint: "worth adding once your chapters are going well" },
  { decision: "skip", hint: "not now: each says why", ownHint: "not in your chapters: add any of them any time" },
  { decision: "done", hint: "already reliable", ownHint: "already reliable" },
];

function TopicRow({ topic, actionable }: { topic: TopicPlan; actionable: boolean }) {
  return (
    <li className="pl-topic" data-decision={topic.decision}>
      <div className="pl-topic__body">
        <p className="pl-topic__name">
          {topic.name} <span className="pl-topic__level" data-level={topic.level}>{LEVEL_LABEL[topic.level]}</span>
          {topic.speed && <span className="pl-topic__speed"> · {SPEED_LABEL[topic.speed]}</span>}
          <span className="pl-topic__section"> · {topic.section}</span>
        </p>
        <p className="pl-topic__why">{topic.why}</p>
      </div>
      {actionable && topic.href ? (
        <Link
          href={topic.href}
          className="ed-btn pl-topic__go"
          data-weight="secondary"
          onClick={() => startPlanTrail([{ title: topic.name, href: topic.href! }], 0)}
        >
          Practise
        </Link>
      ) : (
        <span />
      )}
    </li>
  );
}

export default function TopicGroups({
  topics,
  own,
  marksShort,
  onChangeChapters,
}: {
  topics: TopicPlan[];
  own: boolean;
  /** Marks the counted score is still below the target; 0 or less when it reaches it. */
  marksShort: number;
  onChangeChapters: () => void;
}) {
  const byGain = (a: TopicPlan, b: TopicPlan) => b.gain - a.gain;
  const focus = topics.filter((t) => t.decision === "must").sort(byGain);
  return (
    <>
      <p className="pl-topics__change">
        <button type="button" className="pf-link pl-linkbtn" onClick={onChangeChapters}>
          {own ? "Change your chapters" : "Pick your own chapters"}
        </button>
        <span className="pf-hint"> · see how many questions a paper each one brings</span>
      </p>
      {focus.length > 0 ? (
        <>
          <ul className="pl-topics__list">
            {focus.slice(0, FOCUS_SHOWN).map((t) => (
              <TopicRow key={t.key} topic={t} actionable />
            ))}
          </ul>
          {focus.length > FOCUS_SHOWN && (
            <details className="pl-fold">
              <summary>
                {focus.length - FOCUS_SHOWN} more Focus topics <span className="pf-hint">Up next brings each one round in turn</span>
              </summary>
              <ul className="pl-topics__list">
                {focus.slice(FOCUS_SHOWN).map((t) => (
                  <TopicRow key={t.key} topic={t} actionable />
                ))}
              </ul>
            </details>
          )}
        </>
      ) : (
        <p className="pf-note">
          {marksShort > 0
            ? `Every topic looks strong in your practice, but your tests are about ${Math.round(marksShort)} marks short of your goal. A fresh timed test, first in Up next, shows where.`
            : "No Focus topics: your tests already reach your target."}
        </p>
      )}
      {FOLDED.map(({ decision, hint, ownHint }) => {
        const group = topics.filter((t) => t.decision === decision).sort(byGain);
        if (group.length === 0) return null;
        return (
          <details key={decision} className="pl-fold">
            <summary>
              {DECISION_LABEL[decision]} ({group.length}) <span className="pf-hint">{own ? ownHint : hint}</span>
            </summary>
            <ul className="pl-topics__list">
              {group.map((t) => (
                <TopicRow key={t.key} topic={t} actionable={decision === "bonus"} />
              ))}
            </ul>
          </details>
        );
      })}
    </>
  );
}
