// KeepAnswersStrip — the practice players' one sign-in ask: after 5 checked answers, signed out, say they live on this device only
"use client";

import { useEffect } from "react";
import { trackEvent } from "@/app/components/analytics";
import { useSignInAction } from "@/app/cat-prep/lib/useSignInAction";
import { useKeepAnswersPrompt } from "@/app/cat-prep/lib/keepAnswersPrompt";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

const PROMPT_NAME = "keep_answers";

// Once per stage per page load, however many players mount the strip.
const reportedStages = new Set<number>();

export default function KeepAnswersStrip() {
  const prompt = useKeepAnswersPrompt();
  const { error, signing, signIn: keep } = useSignInAction(SIGN_IN_LOCATION.practiceStrip);
  const stage = prompt?.stage ?? null;
  const checkedCount = prompt?.checkedCount ?? 0;

  useEffect(() => {
    if (stage === null || reportedStages.has(stage)) return;
    reportedStages.add(stage);
    trackEvent(ANALYTICS_EVENT.signinPromptShown, { prompt: PROMPT_NAME, stage, checked_count: checkedCount });
  }, [stage, checkedCount]);

  if (!prompt) return null;

  const { dismiss } = prompt;
  const notNow = () => {
    trackEvent(ANALYTICS_EVENT.signinPromptDismissed, { prompt: PROMPT_NAME, stage: prompt.stage });
    dismiss();
  };

  return (
    <aside className="keep-strip" aria-label="Keep your answers">
      <p className="keep-strip__title">
        Your {prompt.checkedCount} checked answers are saved on this device only.
      </p>
      <p className="keep-strip__body">
        Sign in with Google to keep them on any phone or laptop and see them in your profile. One
        tap, no password, and we never post anything.
      </p>
      {error && (
        <p className="keep-strip__error" role="alert">
          {error}
        </p>
      )}
      <div className="keep-strip__actions">
        <button
          type="button"
          className="ed-btn"
          data-weight="primary"
          onClick={keep}
          disabled={signing}
          aria-busy={signing}
        >
          {signing ? "Signing in…" : "Keep my answers"}
        </button>
        <button type="button" className="ed-btn" data-weight="quiet" onClick={notNow}>
          Not now
        </button>
      </div>
    </aside>
  );
}
