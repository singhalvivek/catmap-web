// ProfileSetupModal — the one-time prompt after a user's first sign-in: their details, then on a second page their target percentile, then on to the plan if that is where they were going
"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "firebase/auth";
import { useDialog } from "../lib/useDialog";
import { saveMyProfile } from "../lib/meApi";
import ProfileForm from "./ProfileForm";
import { CONSENT_SOURCE, PROFILE_ACTION } from "@/constants/userProfile";
import { MY_PLAN_PATH } from "@/constants/routes";
import TargetForm from "../plan/TargetForm";
import { PLAN_CHANGED_EVENT, takePlanIntent } from "../lib/planIntent";

type Page = "details" | "goal";

export default function ProfileSetupModal({
  user,
  onDone,
}: {
  user: User;
  onDone: () => void;
}) {
  const titleId = useId();
  const router = useRouter();
  const [page, setPage] = useState<Page>("details");
  const [skipping, setSkipping] = useState(false);
  const closed = useRef(false);

  /** Backdrop, Escape, "Not now", Save and a conflict can all race to close it; only the first counts. */
  function finish() {
    if (closed.current) return;
    closed.current = true;
    onDone();
  }

  /** After the goal (or skipping it): on to the plan if the student came here for it, and tell an open plan to reload. */
  function finishGoal(saved: boolean) {
    if (saved) window.dispatchEvent(new Event(PLAN_CHANGED_EVENT));
    finish();
    if (takePlanIntent()) router.push(MY_PLAN_PATH);
  }

  /**
   * Closing the details page any way other than Save counts as "Not now", so the prompt doesn't come back
   * on every page; the goal is still asked next. If the skip call fails, it goes on anyway and asks again later.
   */
  async function skip() {
    if (closed.current || skipping) return;
    setSkipping(true);
    await saveMyProfile(user, { action: PROFILE_ACTION.skip }).catch(() => undefined);
    setSkipping(false);
    setPage("goal");
  }

  const dialogRef = useDialog(() => (page === "details" ? skip() : finishGoal(false)));

  return (
    <>
      <div className="fixed inset-0 z-[201] bg-black/50" onClick={() => (page === "details" ? skip() : finishGoal(false))} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed z-[202] top-1/2 left-1/2 sign-in-modal pform-modal"
      >
        {page === "goal" ? (
          <>
            <p className="pl-steps">2 of 2</p>
            <p id={titleId} className="display sign-in-modal__title">What percentile are you aiming for?</p>
            <p className="sign-in-modal__body">
              Your plan works towards this, and changes as you get stronger. You can change the goal any time.
            </p>
            <TargetForm
              user={user}
              initial={null}
              submitLabel="Save and see my plan"
              onSaved={() => finishGoal(true)}
              onCancel={() => finishGoal(false)}
              cancelLabel="Later"
            />
          </>
        ) : (
          <>
        <p className="pl-steps">1 of 2</p>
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
          submitLabel="Next"
          onSaved={() => setPage("goal")}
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
          </>
        )}
      </div>
    </>
  );
}
