// PlanNudge — the personal plan's invitation and next step: opens in the middle once for each new step, and after it is closed sits as a pill at the bottom
"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { MY_PLAN_PATH } from "@/constants/routes";
import { SIGN_IN_LOCATION, ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import type { NextStep, NextStepState } from "@/app/cat-prep/models/learner";
import { fetchMyNextStep, fetchMyProfile } from "@/app/cat-prep/lib/meApi";
import { learnTrail, startPlanTrail } from "@/app/cat-prep/lib/planTrail";
import { hasPlanIntent, setPlanIntent, takePlanIntent } from "@/app/cat-prep/lib/planIntent";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { useIsHydrated } from "@/app/cat-prep/lib/useIsHydrated";
import { useDialog } from "@/app/cat-prep/lib/useDialog";
import { trackEvent } from "@/app/components/analytics";

type View = { kind: "loading" } | { kind: "signed_out" } | { kind: "plan"; step: NextStep } | { kind: "error" };
type NudgeState = NextStepState | "signed_out";

type Copy = { eyebrow: string; title: string; body: string | null; cta: string; href: string | null; note: string | null; pill: string };

/** The three stops on the way to a plan, drawn as a line; `reached` is how many are done. */
const STOPS = ["Your goal", "Quick start check", "A plan that adapts"];
const REACHED: Record<NudgeState, number> = { signed_out: 0, setup: 0, baseline: 1, strategy: 2, ready: 3 };

// localStorage: the steps whose card the student has closed. Each opens in the middle once; a new step opens again.
const SEEN_KEY = "sn_plan_nudge_seen";

const SIGNED_OUT: Copy = {
  eyebrow: "Your personal CAT plan",
  title: "A plan that grows with you",
  body: "It tells you what to study next, picks the topics that add the most marks for you, and keeps adjusting as you get stronger. A quick check of where you stand gets it started.",
  cta: "Build my plan",
  href: null,
  note: "Sign in with Google · a minute to set up",
  pill: "Your CAT plan",
};

function copyFor(step: NextStep): Copy {
  switch (step.state) {
    case "setup":
      return { eyebrow: "Your personal CAT plan", title: "One question to go: your target percentile", body: "Your plan works towards it and changes as you improve.", cta: "Set my goal", href: MY_PLAN_PATH, note: null, pill: "Finish your plan" };
    case "baseline":
      return {
        eyebrow: `Your plan · ${step.testsDone} of 3 tests done`,
        title: `Next: ${step.item?.title ?? "your starting tests"}`,
        body: "Just the starting point: it shows your plan where you stand today. After that, the plan keeps adjusting as you practise.",
        cta: "Start",
        href: step.item?.href ?? MY_PLAN_PATH,
        note: null,
        pill: "Next test",
      };
    case "strategy":
      return {
        eyebrow: "Your plan",
        title: "Your tests are in. Choose how to prepare",
        body: step.nowPercentile !== null ? `You're around ${step.nowPercentile} percentile now.` : null,
        cta: "Choose",
        href: MY_PLAN_PATH,
        note: null,
        pill: "Choose your plan",
      };
    case "ready":
      return {
        eyebrow: ["Your plan", step.status].filter(Boolean).join(" · "),
        title: step.item ? `Up next: ${step.item.title}` : "You're up to date",
        body:
          [step.goalPercentile !== null ? `Goal ${step.goalPercentile} percentile` : null, step.nowPercentile !== null ? `you're around ${step.nowPercentile}` : null]
            .filter(Boolean)
            .join(" · ") || null,
        cta: step.item?.kind === "continue" ? "Continue" : step.item?.kind === "learn" ? "Learn it" : step.item?.kind === "revise" ? "Revise" : "Start",
        href: step.item?.href ?? MY_PLAN_PATH,
        note: null,
        pill: "Up next",
      };
  }
}

function readSeen(): NudgeState[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as NudgeState[];
  } catch {
    return [];
  }
}

function markSeen(state: NudgeState): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...readSeen(), state])]));
  } catch {
    // storage unavailable — the card opens in the middle again next visit
  }
}

function Stops({ reached }: { reached: number }) {
  return (
    <ol className="pl-stops" aria-label={`${Math.min(reached, STOPS.length)} of ${STOPS.length} steps done`}>
      {STOPS.map((label, i) => (
        <li key={label} className="pl-stops__stop" data-state={i < reached ? "done" : i === reached ? "now" : "later"}>
          <span className="pl-stops__dot" aria-hidden="true" />
          <span className="pl-stops__label">{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** The open card: a dialog in the middle of the screen. Its own component, so Escape and the focus trap exist only while it shows. */
function NudgeCard({ onClose, children, titleId }: { onClose: () => void; children: ReactNode; titleId: string }) {
  const dialogRef = useDialog(onClose);
  return (
    <>
      <div className="fixed inset-0 z-[180] bg-black/40" onClick={onClose} aria-hidden />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="pl-nudge">
        <button type="button" className="pl-nudge__close" onClick={onClose} aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
        {children}
      </div>
    </>
  );
}

export default function PlanNudge() {
  const router = useRouter();
  const titleId = useId();
  const isHydrated = useIsHydrated();
  const [view, setView] = useState<View>({ kind: "loading" });
  // null until the student opens or closes it on this page; until then, whether this step was seen decides.
  const [open, setOpen] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u: User | null) => {
      if (!u) {
        setView({ kind: "signed_out" });
        return;
      }
      // Back from signing in for the plan: always to the plan page. A returning student is done; a new one keeps the
      // intent for the profile window, which only the site's own header shows (not the home page's), and which asks
      // the goal there.
      if (hasPlanIntent()) {
        fetchMyProfile(u)
          .then((profile) => {
            if (profile.exists) takePlanIntent();
          })
          .catch(() => undefined)
          .finally(() => router.push(MY_PLAN_PATH));
      }
      fetchMyNextStep(u)
        .then((step) => setView({ kind: "plan", step }))
        .catch(() => setView({ kind: "error" }));
    });
  }, [router]);

  const state: NudgeState = view.kind === "plan" ? view.step.state : "signed_out";
  const close = () => {
    markSeen(state);
    setOpen(false);
  };

  if (!isHydrated || view.kind === "loading" || view.kind === "error") return null;

  // A running plan stays a pill: the student knows it is there. Each earlier step opens in the middle once.
  const isOpen = open ?? (state !== "ready" && !readSeen().includes(state));
  const copy = view.kind === "signed_out" ? SIGNED_OUT : copyFor(view.step);

  async function signInForPlan() {
    setBusy(true);
    setError(null);
    setPlanIntent();
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.plan);
      markSeen("signed_out");
      setOpen(false);
    } catch (err) {
      takePlanIntent();
      setError(signInErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!isOpen) {
    return (
      <button type="button" className="pl-nudge-pill" onClick={() => setOpen(true)} aria-label={`${copy.pill}: open`}>
        <span className="pl-nudge-pill__dot" aria-hidden="true" /> {copy.pill}
      </button>
    );
  }

  const onCta = () => {
    // A learn or revise item walks its lesson steps, so the lesson page offers "Done, start practising".
    if (view.kind === "plan" && view.step.item) startPlanTrail(learnTrail(view.step.item, []), 0);
    trackEvent(ANALYTICS_EVENT.planItemStarted, { kind: view.kind === "plan" ? view.step.item?.kind ?? state : state, topic: "", position: 0 });
  };

  return (
    <NudgeCard onClose={close} titleId={titleId}>
        <p className="pl-nudge__eyebrow">{copy.eyebrow}</p>
        <p id={titleId} className="display pl-nudge__title">{copy.title}</p>
        {copy.body && <p className="pl-nudge__body">{copy.body}</p>}
        {state !== "ready" && <Stops reached={REACHED[state]} />}
        <div className="pl-nudge__actions">
          {copy.href ? (
            <Link href={copy.href} className="ed-btn" data-weight="primary" onClick={onCta}>
              {copy.cta}
            </Link>
          ) : (
            <button type="button" className="ed-btn" data-weight="primary" onClick={signInForPlan} disabled={busy}>
              {busy ? "Opening Google…" : copy.cta}
            </button>
          )}
          {view.kind === "plan" && copy.href !== MY_PLAN_PATH ? (
            <Link href={MY_PLAN_PATH} className="pl-nudge__link">See plan</Link>
          ) : (
            <button type="button" className="pl-nudge__link" onClick={close}>Not now</button>
          )}
        </div>
        {copy.note && <p className="pl-nudge__note">{copy.note}</p>}
        {error && <p className="pform-error" role="alert">{error}</p>}
    </NudgeCard>
  );
}
