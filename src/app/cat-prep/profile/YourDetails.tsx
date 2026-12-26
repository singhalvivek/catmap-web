// YourDetails — the Profile page section for editing profile details and email/WhatsApp consent, with the plan's target percentile
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MY_PLAN_PATH } from "@/constants/routes";
import type { User } from "firebase/auth";
import ProfileForm from "@/app/cat-prep/components/ProfileForm";
import TargetForm from "@/app/cat-prep/plan/TargetForm";
import { fetchMyProfile } from "@/app/cat-prep/lib/meApi";
import { CONSENT_SOURCE } from "@/constants/userProfile";
import type { ProfileView } from "@/app/cat-prep/models/userProfile";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; profile: ProfileView; version: number };

export default function YourDetails({ user }: { user: User }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadedAfterConflict, setReloadedAfterConflict] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);

  const load = useCallback(
    (isCancelled: () => boolean = () => false) =>
      fetchMyProfile(user)
        .then((profile) => {
          if (isCancelled()) return;
          // A new version remounts the form, so it shows what is stored now.
          setState((prev) => ({
            status: "ready",
            profile,
            version: prev.status === "ready" ? prev.version + 1 : 0,
          }));
        })
        .catch(() => !isCancelled() && setState({ status: "error" })),
    [user],
  );

  useEffect(() => {
    let cancelled = false;
    load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  function handleConflict() {
    setReloadedAfterConflict(true);
    load();
  }

  return (
    <section className="pf-sec pf-details" aria-labelledby="your-details-heading">
      <h2 id="your-details-heading" className="pf-sec__title">Your details</h2>
      {state.status === "loading" && <p className="pf-note">Loading…</p>}
      {state.status === "error" && <p className="pf-note">Could not load your details. Refresh to try again.</p>}
      {reloadedAfterConflict && state.status === "ready" && (
        <p className="pform-error" role="alert" style={{ marginBottom: 12 }}>
          Your update choices were changed somewhere else, for example from an unsubscribe link,
          so nothing was saved. This shows them as they are now; make your changes and save again.
        </p>
      )}
      {state.status === "ready" && (
        <div className="pl-goal-form">
          <TargetForm
            key={`goal-${state.profile.targetPercentile ?? "none"}`}
            user={user}
            initial={state.profile.targetPercentile}
            submitLabel="Save target"
            onSaved={() => {
              setGoalSaved(true);
              load();
            }}
          />
          {goalSaved && <p className="pform-saved" role="status">Target saved. Your plan has been updated.</p>}
          <p className="pform-why">Your <Link href={MY_PLAN_PATH} className="pf-link">plan</Link> works towards this.</p>
        </div>
      )}
      {state.status === "ready" && (
        <ProfileForm
          key={`${user.uid}-${state.version}`}
          user={user}
          profile={state.profile}
          source={CONSENT_SOURCE.profilePage}
          submitLabel="Save details"
          onSaved={(profile) => {
            setReloadedAfterConflict(false);
            setState((prev) => ({
              status: "ready",
              profile,
              version: prev.status === "ready" ? prev.version : 0,
            }));
          }}
          onConflict={handleConflict}
        />
      )}
    </section>
  );
}
