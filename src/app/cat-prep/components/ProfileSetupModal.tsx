// ProfileSetupModal — the one-time "complete your profile" prompt after a user's first sign-in
"use client";

import { useId, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { useDialog } from "../lib/useDialog";
import { saveMyProfile } from "../lib/meApi";
import ProfileForm from "./ProfileForm";
import { CONSENT_SOURCE, PROFILE_ACTION } from "@/constants/userProfile";

export default function ProfileSetupModal({
  user,
  onDone,
}: {
  user: User;
  onDone: () => void;
}) {
  const titleId = useId();
  const [skipping, setSkipping] = useState(false);
  const closed = useRef(false);

  /** Backdrop, Escape, "Not now", Save and a conflict can all race to close it; only the first counts. */
  function finish() {
    if (closed.current) return;
    closed.current = true;
    onDone();
  }

  /**
   * Closing any way other than Save counts as "Not now", so the prompt doesn't come back
   * on every page. If the skip call fails, it closes anyway and asks again on a later visit.
   */
  async function skip() {
    if (closed.current || skipping) return;
    setSkipping(true);
    await saveMyProfile(user, { action: PROFILE_ACTION.skip }).catch(() => undefined);
    finish();
  }

  const dialogRef = useDialog(skip);

  return (
    <>
      <div className="fixed inset-0 z-[201] bg-black/50" onClick={skip} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed z-[202] top-1/2 left-1/2 sign-in-modal pform-modal"
      >
        <p id={titleId} className="display sign-in-modal__title">
          Complete your profile
        </p>
        <p className="sign-in-modal__body">
          Thirty seconds. It tells us who StudyNaksha is for, so we build the right things next.
        </p>
        <ProfileForm
          user={user}
          profile={null}
          source={CONSENT_SOURCE.profileSetup}
          submitLabel="Save"
          onSaved={finish}
          // Another tab already set the profile up; nothing left to ask here.
          onConflict={finish}
          nudgeConsent
          secondaryAction={
            <button
              type="button"
              className="ed-btn"
              data-weight="muted"
              onClick={skip}
              disabled={skipping}
            >
              Not now
            </button>
          }
        />
      </div>
    </>
  );
}
