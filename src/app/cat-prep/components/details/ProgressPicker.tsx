// ProgressPicker — the subtopic's status as three stops on a short line; asks for sign-in when signed out
"use client";

import { ProgressStatus } from "../../models/progress";

const STATUS_OPTIONS = [
  { value: ProgressStatus.NOT_STARTED, label: "Not started", state: "inert" },
  { value: ProgressStatus.IN_PROGRESS, label: "In progress", state: "caution" },
  { value: ProgressStatus.COMPLETED, label: "Done", state: "correct" },
] as const;

export default function ProgressPicker({
  status,
  isLoggedIn,
  saving,
  error,
  onStatusChange,
  onNeedSignIn,
}: {
  status: ProgressStatus;
  isLoggedIn: boolean;
  saving: boolean;
  error: string | null;
  onStatusChange: (s: ProgressStatus) => void;
  onNeedSignIn: () => void;
}) {
  const reached = STATUS_OPTIONS.findIndex((s) => s.value === status);

  return (
    <div className="nk-status">
      <p className="nk-reader__label" id="nk-status-label">
        Your progress
      </p>
      {/* A three-way choice, so a radiogroup; drawn as stops on a line because the states
          are an order, and the line fills up to the one you are at. */}
      <div className="nk-status__line" role="radiogroup" aria-labelledby="nk-status-label">
        {STATUS_OPTIONS.map((s, i) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={status === s.value}
            onClick={() => {
              if (!isLoggedIn) {
                onNeedSignIn();
                return;
              }
              onStatusChange(s.value);
            }}
            disabled={saving}
            aria-busy={saving}
            className="nk-status__stop"
            data-state={s.state}
            data-reached={i <= reached}
          >
            <span className="nk-status__dot" aria-hidden="true" />
            <span className="nk-status__name">{s.label}</span>
          </button>
        ))}
      </div>
      {error && (
        <p className="ed-notice" data-state="wrong" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
    </div>
  );
}
