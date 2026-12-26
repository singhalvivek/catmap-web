// TargetForm — the target percentile: asked in the profile window after sign-in, and on the plan page when it is missing
"use client";

import { useId, useState } from "react";
import type { User } from "firebase/auth";
import { TARGET_PERCENTILE_MAX, TARGET_PERCENTILE_MIN } from "@/constants/plan";
import { saveMyPlan } from "@/app/cat-prep/lib/meApi";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";

/** Shown in an empty goal field; a prefilled number would read as a goal already saved. */
const TARGET_PLACEHOLDER = "e.g. 95";

export default function TargetForm({
  user,
  initial,
  onSaved,
  onCancel,
  submitLabel,
  cancelLabel = "Cancel",
}: {
  user: User;
  initial: number | null;
  onSaved: () => void;
  onCancel?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
}) {
  const id = useId();
  const [target, setTarget] = useState(initial === null ? "" : String(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const targetPercentile = Number(target);
    if (target.trim() === "" || !Number.isFinite(targetPercentile) || targetPercentile < TARGET_PERCENTILE_MIN || targetPercentile > TARGET_PERCENTILE_MAX) {
      setError(`Enter a percentile between ${TARGET_PERCENTILE_MIN} and ${TARGET_PERCENTILE_MAX}.`);
      setSaving(false);
      return;
    }
    try {
      const result = await saveMyPlan(user, { targetPercentile });
      if (result.ok) {
        trackEvent(ANALYTICS_EVENT.planSettingsSaved, { step: "target", target: targetPercentile, first: initial === null });
        onSaved();
        return;
      }
      setError(result.errors?.targetPercentile ?? "Could not save. Please try again.");
    } catch {
      setError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="pform pl-form" onSubmit={handleSubmit} noValidate>
      <label className="pform-row" htmlFor={`${id}-target`}>
        <span className="pform-label">Target percentile</span>
        <input
          id={`${id}-target`}
          className="ed-field"
          type="number"
          inputMode="decimal"
          step="0.1"
          min={TARGET_PERCENTILE_MIN}
          max={TARGET_PERCENTILE_MAX}
          value={target}
          placeholder={TARGET_PLACEHOLDER}
          onChange={(e) => setTarget(e.target.value)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <span id={`${id}-error`} className="pform-error" role="alert">
            {error}
          </span>
        )}
      </label>
      <div className="pform-actions">
        <button type="submit" className="ed-btn" data-weight="primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel ?? (initial === null ? "Next" : "Update goal")}
        </button>
        {onCancel && (
          <button type="button" className="ed-btn" data-weight="secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
        )}
      </div>
    </form>
  );
}
