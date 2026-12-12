// ProfileForm — name, target exam/year, status, WhatsApp and the one updates-consent box; used by the setup modal and the Profile page
"use client";

import { useId, useState } from "react";
import type { User } from "firebase/auth";
import {
  CURRENT_STATUSES,
  NAME_MAX_LENGTH,
  TARGET_EXAMS,
  targetYearOptions,
  PROFILE_ACTION,
  UPDATES_CONSENT_TEXT,
  UPDATES_CONSENT_WHY,
  type ConsentSource,
} from "@/constants/userProfile";
import {
  normalizeIndianMobile,
  parseProfileInput,
  type ProfileErrors,
  type ProfileField,
} from "@/lib/userProfileInput";
import { saveMyProfile } from "@/app/cat-prep/lib/meApi";
import type { ProfileView } from "@/app/cat-prep/models/userProfile";

type FormState = {
  name: string;
  targetExam: string;
  targetYear: string;
  currentStatus: string;
  whatsapp: string;
  updatesConsent: boolean;
};

function initialState(user: User, profile: ProfileView | null): FormState {
  const d = profile?.details;
  return {
    name: d?.name ?? user.displayName ?? "",
    targetExam: d?.targetExam ?? "",
    targetYear: d?.targetYear ? String(d.targetYear) : "",
    currentStatus: d?.currentStatus ?? "",
    whatsapp: d?.whatsapp ?? "",
    // Always starts unticked for a new profile: a pre-ticked box is not consent.
    updatesConsent: profile?.updatesConsent ?? false,
  };
}

export default function ProfileForm({
  user,
  profile,
  source,
  submitLabel,
  onSaved,
  onConflict,
  secondaryAction,
  nudgeConsent = false,
}: {
  user: User;
  profile: ProfileView | null;
  source: ConsentSource;
  submitLabel: string;
  onSaved: (profile: ProfileView) => void;
  /** Consent changed elsewhere since `profile` was loaded; nothing was saved. */
  onConflict: () => void;
  secondaryAction?: React.ReactNode;
  /**
   * Save looks inactive, though it still works, until the number is valid and the updates
   * box is ticked, so it lights up only once the box is ticked.
   */
  nudgeConsent?: boolean;
}) {
  const [form, setForm] = useState<FormState>(() => initialState(user, profile));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const id = useId();
  const saveHighlighted =
    !nudgeConsent || (form.updatesConsent && normalizeIndianMobile(form.whatsapp) !== null);
  const years = targetYearOptions(new Date(), profile?.details.targetYear);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setSavedOnce(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFailed(false);
    const parsed = parseProfileInput(form, new Date(), profile?.details.targetYear);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setSaving(true);
    try {
      const result = await saveMyProfile(
        user,
        {
          action: PROFILE_ACTION.save,
          profile: parsed.value,
          consentBasis: { updatesConsent: profile?.updatesConsent ?? false },
        },
        source,
      );
      if (result.ok) {
        setSavedOnce(true);
        onSaved(result.profile);
      } else if (result.conflict) {
        onConflict();
      } else if (result.errors) {
        setErrors(result.errors);
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const fieldProps = (field: ProfileField) => ({
    id: `${id}-${field}`,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
  });

  const errorText = (field: ProfileField) =>
    errors[field] ? (
      <span id={`${id}-${field}-error`} className="pform-error">
        {errors[field]}
      </span>
    ) : null;

  return (
    <form className="pform" onSubmit={handleSubmit} noValidate>
      <label className="pform-row" htmlFor={`${id}-name`}>
        <span className="pform-label">Name</span>
        <input
          {...fieldProps("name")}
          className="ed-field"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
        {errorText("name")}
      </label>

      <div className="pform-pair">
        <label className="pform-row" htmlFor={`${id}-targetExam`}>
          <span className="pform-label">Target exam</span>
          <select
            {...fieldProps("targetExam")}
            className="ed-field"
            value={form.targetExam}
            onChange={(e) => update("targetExam", e.target.value)}
          >
            <option value="" disabled>Choose…</option>
            {TARGET_EXAMS.map((exam) => (
              <option key={exam} value={exam}>{exam}</option>
            ))}
          </select>
          {errorText("targetExam")}
        </label>

        <label className="pform-row" htmlFor={`${id}-targetYear`}>
          <span className="pform-label">Year</span>
          <select
            {...fieldProps("targetYear")}
            className="ed-field"
            value={form.targetYear}
            onChange={(e) => update("targetYear", e.target.value)}
          >
            <option value="" disabled>Choose…</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          {errorText("targetYear")}
        </label>
      </div>

      <label className="pform-row" htmlFor={`${id}-currentStatus`}>
        <span className="pform-label">Right now you are</span>
        <select
          {...fieldProps("currentStatus")}
          className="ed-field"
          value={form.currentStatus}
          onChange={(e) => update("currentStatus", e.target.value)}
        >
          <option value="" disabled>Choose…</option>
          {CURRENT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        {errorText("currentStatus")}
      </label>

      <label className="pform-row" htmlFor={`${id}-whatsapp`}>
        <span className="pform-label">WhatsApp number</span>
        <input
          {...fieldProps("whatsapp")}
          className="ed-field"
          aria-required="true"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="98765 43210"
          value={form.whatsapp}
          onChange={(e) => update("whatsapp", e.target.value)}
        />
        {errorText("whatsapp")}
      </label>

      <fieldset className="pform-consents">
        <legend className="pform-label">Updates</legend>
        <label className="pform-check">
          <input
            type="checkbox"
            checked={form.updatesConsent}
            onChange={(e) => update("updatesConsent", e.target.checked)}
          />
          <span>
            {UPDATES_CONSENT_TEXT}
            <span className="pform-why">{UPDATES_CONSENT_WHY}</span>
          </span>
        </label>
      </fieldset>

      {failed && (
        <p className="pform-error" role="alert">Could not save. Please try again.</p>
      )}

      {savedOnce && !secondaryAction && (
        <p className="pform-saved" role="status">Saved.</p>
      )}

      <div className="pform-actions">
        <button
          type="submit"
          className="ed-btn"
          data-weight={saveHighlighted ? "primary" : "muted"}
          disabled={saving}
          aria-busy={saving}
        >
          {saving ? "Saving…" : submitLabel}
        </button>
        {secondaryAction}
      </div>
    </form>
  );
}
