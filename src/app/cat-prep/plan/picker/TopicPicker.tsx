// TopicPicker — the student picks their own chapters: each shows how many questions a paper it brings, and the meter says when they cover the goal
"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import type { GoalPlan, PlanSettings, TopicPlan } from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PAPER_QUESTIONS } from "@/constants/plan";
import { COVERAGE_SECTIONS, coversGoal, shortSection, supportedPercentile } from "@/lib/coverage";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { saveMyPlan } from "@/app/cat-prep/lib/meApi";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import CoverageMeter, { minimumPhrase, sectionName } from "./CoverageMeter";
import PickerRow, { type RowLock } from "./PickerRow";
import { bestToAdd, countFor, initialTicks, isDaily, prerequisitesOf, savePatch, topUp } from "./pickerModel";

/** Chapters asked less than this often a paper are folded away as "Rarely asked". */
const RARE_BELOW = 0.5;

export default function TopicPicker({
  user,
  goal,
  settings,
  onSaved,
  onClose,
}: {
  user: User;
  goal: GoalPlan;
  settings: PlanSettings;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { topics, coverage } = goal;
  const target = settings.targetPercentile;
  const [ticked, setTicked] = useState<Set<string>>(() => initialTicks(topics, coverage, settings));
  const [tab, setTab] = useState<PyqSection>("QA");
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { counted, count } = countFor(topics, ticked);
  const short = shortSection(count, coverage.need);
  const enough = coversGoal(count, coverage.need, coverage.basis.available);
  const supported = enough ? null : supportedPercentile(count, coverage.basis);
  const chip = bestToAdd(topics, counted, short ?? undefined)[0] ?? null;

  /** Why a row cannot be changed: always in, or a prerequisite of a ticked chapter. */
  function lockOf(t: TopicPlan): RowLock {
    if (isDaily(t.key)) return { kind: "daily" };
    if (t.decision === "done") return { kind: "strong" };
    if (!ticked.has(t.key) && counted.has(t.key)) {
      const by = [...ticked].find((k) => prerequisitesOf(k).includes(t.key));
      return { kind: "needed", by: (by && getLearnerTopic(by)?.name) || "a chapter you picked" };
    }
    return null;
  }

  const toggle = (key: string) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const addAll = (list: TopicPlan[]) => setTicked((prev) => new Set([...prev, ...list.map((t) => t.key)]));

  async function save(selection: Set<string>, newTarget?: number) {
    setSaving(true);
    setError(null);
    const patch = { ...savePatch(topics, selection, coverage), ...(newTarget !== undefined ? { targetPercentile: newTarget } : {}) };
    const result = await saveMyPlan(user, patch).catch(() => ({ ok: false as const, errors: undefined }));
    setSaving(false);
    if (!result.ok) {
      setError(result.errors?.pickedTopics ?? "Could not save. Please try again.");
      return;
    }
    const after = countFor(topics, selection).count;
    trackEvent(ANALYTICS_EVENT.planSettingsSaved, {
      step: "chapters",
      count: after.total,
      need: coverage.need.need,
      enough: coversGoal(after, coverage.need, coverage.basis.available),
      target,
      preset: patch.strategy && !patch.pickedTopics ? patch.strategy : "custom",
    });
    onSaved();
  }

  // A section below its minimum cannot be saved (the meter says why); short only on the total, the student decides.
  const onSave = () => (short ? undefined : enough ? save(ticked) : setConfirm(true));
  const fixes = topUp(topics, ticked, coverage);

  const sectionTopics = topics.filter((t) => t.section === tab).sort((a, b) => b.perPaper - a.perPaper);
  const common = sectionTopics.filter((t) => t.perPaper >= RARE_BELOW);
  const rare = sectionTopics.filter((t) => t.perPaper < RARE_BELOW);
  const groups = [...new Set(common.map((t) => t.group))];
  const row = (t: TopicPlan) => (
    <PickerRow key={t.key} topic={t} checked={counted.has(t.key)} lock={lockOf(t)} onToggle={() => toggle(t.key)} />
  );

  return (
    <div className="pk">
      <button type="button" className="pf-link pl-linkbtn pk__back" onClick={onClose}>← Back to your plan</button>
      <h2 className="pf-sec__title pk__title">Pick your chapters for {target} percentile</h2>
      <p className="pf-foot pk__lede">
        Each chapter shows how many questions it brings to a CAT paper.{" "}
        {settings.strategy === "custom" ? "Your own chapters are ticked; change anything." : "Your plan's current chapters are ticked; change anything."}
      </p>
      <p className="pk__presets">
        <button type="button" className="pf-link pl-linkbtn" onClick={() => setTicked(initialTicks(topics, coverage, { ...settings, strategy: "selective" }))}>
          Back to suggested
        </button>
        {" · "}
        <button type="button" className="pf-link pl-linkbtn" onClick={() => setTicked(initialTicks(topics, coverage, { ...settings, strategy: "everything" }))}>
          Tick everything
        </button>
      </p>

      <div className="pk-tabs" role="tablist" aria-label="Sections">
        {COVERAGE_SECTIONS.map((s) => {
          const below = count.bySection[s] + 1e-9 < coverage.need.minimums[s];
          return (
            <button key={s} type="button" role="tab" aria-selected={tab === s} className="pk-tab" data-active={tab === s || undefined} onClick={() => setTab(s)}>
              {sectionName(s)} <span className="pk-tab__n">{Math.round(count.bySection[s])}</span>
              {below && <span className="pk-tab__warn" aria-label="below its minimum">!</span>}
            </button>
          );
        })}
      </div>

      <p className="pk-section-line">
        Ticked chapters cover about {Math.round(count.bySection[tab])} of the {PAPER_QUESTIONS[tab]} {sectionName(tab)} questions in a paper
        {` · needs ${minimumPhrase(tab, coverage.need.minimums[tab])}`}
      </p>

      {groups.map((g) => (
        <section key={g} className="pk-group" aria-label={g}>
          <h3 className="pk-group__title">{g}</h3>
          <ul className="pk-list">{common.filter((t) => t.group === g).map(row)}</ul>
        </section>
      ))}
      {rare.length > 0 && (
        <details className="pl-fold">
          <summary>Rarely asked ({rare.length})</summary>
          <ul className="pk-list">{rare.map(row)}</ul>
        </details>
      )}

      <details className="pl-fold pk-how">
        <summary>How we work this out</summary>
        <p className="pf-foot">
          A CAT paper has 68 questions of 3 marks each. Once you have prepared a chapter well (about 4 in 5 of its medium questions
          right), each of its questions brings about {coverage.basis.perQuestion.toFixed(2)} marks on average, after the −1 for a
          wrong option. Your goal&apos;s marks, plus 10% because papers vary, divided by that, is the number of questions your chapters need
          to cover. Each section also needs a minimum, so a weak section cannot drag your percentile down; DILR asks for one set more,
          in case a paper leaves out one of your set types. Reading Comprehension is always in: you read a passage every day.
        </p>
      </details>

      {error && <p className="pform-error" role="alert">{error}</p>}

      <CoverageMeter
        target={target}
        count={count}
        need={coverage.need}
        available={coverage.basis.available}
        short={short}
        enough={enough}
        supported={supported}
        chip={chip}
        onChip={() => chip && addAll([chip])}
        onSave={onSave}
        saving={saving}
      />

      {confirm && (
        <div className="pk-sheet" role="dialog" aria-modal="true" aria-label="Your chapters are short of your goal">
          <p className="pk-sheet__text">
            {coverage.need.ceiling
              ? `${target} percentile needs every chapter; these cover ${count.total} of the paper's ${coverage.basis.available} questions.`
              : `Your chapters cover ${count.total} of the ${coverage.need.need} questions a paper ${target} percentile needs.`}
            {supported !== null ? ` They cover a goal of about ${supported} percentile.` : ""}
          </p>
          <div className="pk-sheet__actions">
            {fixes.length > 0 && (
              <button
                type="button"
                className="ed-btn"
                data-weight="primary"
                disabled={saving}
                onClick={() => save(new Set([...ticked, ...fixes.map((t) => t.key)]))}
              >
                Add {fixes.length === 1 ? fixes[0].name : `${fixes.length} chapters`} and save
              </button>
            )}
            {supported !== null && (
              <button type="button" className="ed-btn" data-weight="secondary" disabled={saving} onClick={() => save(ticked, supported)}>
                Aim for {supported} instead
              </button>
            )}
            <button type="button" className="pf-link pl-linkbtn" disabled={saving} onClick={() => save(ticked)}>
              Keep {target} anyway
            </button>
            <button type="button" className="pf-link pl-linkbtn" onClick={() => setConfirm(false)}>
              Keep picking
            </button>
          </div>
          {fixes.length > 1 && <p className="pform-why">Adds {fixes.map((t) => t.name).join(", ")}.</p>}
        </div>
      )}
    </div>
  );
}
